/**
 * DAW-E9: Stretch & pitch of one audio clip, the window side. Main renders the clip's ORIGINAL audio range stretched into a NEW
 * file (encrypted for a protected profile; Jobs shows progress and Cancel); this applies ONE `setClipStretch` command (one undo
 * step). Neutral settings (Reset) and settings rendered before (cached source) apply without rendering. If the project or the
 * clip changed while the audio was being made, nothing is applied.
 */
import { readMusic } from '../../../shared/music/model'
import { sectionRefs } from '../../../shared/audioPlayback'
import { planStretch, stretchCommand, type StretchSettings } from '../../../shared/music/clipStretch'
import type { MusicSource } from '../../../shared/music/sources'
import { musicCommand } from './musicEdits'
import { getDocumentSerial, getState } from './project'

type Reply = { ok?: boolean; error?: string; made?: { source: MusicSource }; cached?: string; reset?: boolean } | undefined

export type StretchOutcome = { ok: true; message: string } | { ok: false; problem: string }

/** POLISH-DAW-E9 N1: map internal engine errors to one plain next-step sentence (other problems unchanged). */
export const STRETCH_ENGINE_PROBLEM =
  'The audio engine is not running, so the clip could not be stretched. Nothing was changed. Check Audio in the status bar, then press Apply stretch again.'

const ENGINE_ERRORS = new Set(['engine not ready', 'engine stopped', 'timeout', 'The audio engine stopped during the render. Nothing was saved. Try again.'])

/** Map a derive/stretch error to the user-facing problem line, or null when it is not an engine-stopped case. */
export function stretchEngineProblem(error: string): string | null {
  return ENGINE_ERRORS.has(error) ? STRETCH_ENGINE_PROBLEM : null
}

const secs = (n: number, rate: number): string => (n / rate).toFixed(3)

/** Sample rate of the project's music section (fixed when the project was made); 48 kHz when there is none. */
export function musicSampleRate(): number {
  const m = readMusic(getState().project.music)
  return m.status === 'ok' ? m.section.sampleRate : 48000
}

export async function applyClipStretch(clipId: string, settings: StretchSettings): Promise<StretchOutcome> {
  const fail = (problem: string): StretchOutcome => ({ ok: false, problem })
  try {
    const before = readMusic(getState().project.music)
    if (before.status !== 'ok') return fail('This project has no editable music section.')
    const planned = planStretch(before.section, clipId, settings)
    if (!planned.ok) return fail(planned.reason)
    const serial = getDocumentSerial()
    let made: MusicSource | undefined
    if (!planned.plan.reset && !planned.plan.cached) {
      const reply = (await window.api.audio.derive.stretch(before.section, clipId, settings, sectionRefs(planned.plan.renderSection))) as Reply
      if (!reply?.ok) {
        const err = reply?.error ?? 'The audio could not be stretched.'
        return fail(stretchEngineProblem(err) ?? err)
      }
      made = reply.made?.source
      if (!made && !reply.cached && !reply.reset) return fail('The audio could not be stretched.')
    }
    const after = readMusic(getState().project.music)
    if (serial !== getDocumentSerial() || after.status !== 'ok') return fail('The project changed while the audio was being made. Nothing was changed.')
    const again = planStretch(after.section, clipId, settings)
    if (!again.ok || again.plan.stretch.key !== planned.plan.stretch.key) return fail('The clip changed while the audio was being made. Nothing was changed.')
    const cmd = stretchCommand(again.plan, made)
    if ('reason' in cmd) return fail(cmd.reason)
    const err = musicCommand(cmd)
    if (err) return fail(err)
    const rate = after.section.sampleRate
    const p = again.plan
    return {
      ok: true,
      message: p.reset
        ? `Back to the original audio: ${secs(p.lengthSamples, rate)} s.`
        : `Stretched ${secs(p.lengthSamples, rate)} s → ${secs(p.outputLength, rate)} s (${p.outputLength} samples)${p.cached ? ', reused' : ''}.`
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'The audio could not be stretched.'
    return fail(stretchEngineProblem(msg) ?? msg)
  }
}
