/**
 * Property expressions on the picture settings (EXPRb). One function, `withExpressions`, wraps the prepared picture
 * modulation so Preview and export (both go through `pictureModulation`) read the SAME value per frame.
 *
 * Order per frame: base = modulated value (else the setting's neutral) -> `evalBinding` -> clamped to the setting's range.
 * `audio(n)` reads the n-th (0-based) non-follower modulator of the section as a 0..1 envelope, a pure function of
 * project data and the frame (no live signal, no IO), so it is read-only and never touches the audio thread.
 * A broken or disabled expression yields the base value; the per-expression error goes to `report.bindings["expr:<id>"]`.
 */
import type { MusicSection } from '../music/model'
import { modulationEnd, prepareModulator, readModulators, MOD_LANE_POINTS, type ModSource } from '../music/modulation'
import { TempoMap, videoFrameToMusicSample, type Fps, type SyncModel } from '../music/timebase'
import { VISUAL_PROPS, type VisualProp } from '../music/visualModulationModel'
import type { PreparedVisualModulation, VisualValues } from '../music/visualModulation'
import { evalBinding, type ExprBinding } from './bindings'
import { exprBindingsProblem, splitTarget } from './bindingsModel'

export { exprBindingsProblem, EXPR_CAPS, splitTarget } from './bindingsModel'

/** The section's expressions, validated (an unreadable stored list plays nothing and is never rewritten here). */
export function readExprBindings(s: MusicSection): ExprBinding[] {
  const raw = (s as Record<string, unknown>).exprBindings
  if (raw === undefined || exprBindingsProblem(raw) !== null) return []
  return raw as ExprBinding[]
}

export const setExprBindings = (bindings: ExprBinding[], label: string) => ({ op: 'setExprBindings' as const, bindings, label })

function audioSources(s: MusicSection, tempo: TempoMap | undefined): ModSource[] {
  const end = modulationEnd(s, tempo)
  if (end <= 0) return []
  const out: ModSource[] = []
  for (const m of readModulators(s)) {
    if (m.kind === 'follower') continue
    const src = prepareModulator(m, { sr: s.sampleRate, tempo, end, section: s }, MOD_LANE_POINTS)
    if (typeof src !== 'string') out.push(src)
  }
  return out
}

export function withExpressions(
  prepared: PreparedVisualModulation, s: MusicSection, fps: Fps, sync: SyncModel
): PreparedVisualModulation {
  const live = readExprBindings(s).filter((b) => b.enabled && splitTarget(b.target))
  if (live.length === 0) return prepared
  let tempo: TempoMap | undefined
  try { tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate) } catch { tempo = undefined }
  const sources = audioSources(s, tempo)
  const end = Math.max(0, modulationEnd(s, tempo))
  const rate = fps.num / fps.den
  const report = { bindings: { ...prepared.report.bindings } }
  return {
    active: true,
    report,
    at(frame: number): Map<string, VisualValues> {
      const f = Math.max(0, Math.floor(frame))
      const sample = Math.min(end, Math.max(0, videoFrameToMusicSample(f, sync, s.sampleRate, fps)))
      const out = prepared.at(f)
      const ctx = {
        time: f / rate, frame: f, fps: rate,
        audio: (name: string) => {
          const src = sources[Number(name)]
          const v = src ? src.out(sample) : 0
          return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0
        }
      }
      for (const b of live) {
        const t = splitTarget(b.target)!
        const prop = t.prop as VisualProp
        const r = VISUAL_PROPS[prop]
        const base = out.get(t.layer)?.[prop] ?? r.neutral
        const res = evalBinding(b, base, ctx)
        if (!res.ok) report.bindings[`expr:${b.id}`] = res.error
        const v = Math.min(r.max, Math.max(r.min, res.value))
        out.set(t.layer, { ...out.get(t.layer), [prop]: v })
      }
      return out
    }
  }
}
