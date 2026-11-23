import { useEffect, useMemo, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { MIX_TARGETS, mixPlanToCommand, planMixTools, type MixTarget } from '../../../../shared/music/mixTools'
import { measureTracks, measuredCount } from '../../../../shared/music/mixToolsMeasure'
import { Button, Checkbox, SegmentedControl } from '../../ui'
import { InfoTip } from '../InfoTip'
import { musicCommand } from '../../store/musicEdits'
import { registerCommands } from '../../store/commands'
import { scopedUndoLabel, undoScope } from '../../store/project'
import { decodedMixAnalysis, setMixToolsMediaIds, useDecodedMixAnalysisVersion } from './MixAssistantData'

const APPLY_LABEL = 'Apply mix suggestions'

const TARGETS = [
  { id: 'neutral', label: 'Neutral', title: 'Peaks near -6 dBFS, average near -20 dBFS' },
  { id: 'speech', label: 'Speech', title: 'Peaks near -3 dBFS, average near -18 dBFS' },
  { id: 'music', label: 'Music', title: 'Peaks near -6 dBFS, average near -18 dBFS' },
  { id: 'loud', label: 'Loud', title: 'Peaks near -3 dBFS, average near -14 dBFS' }
]

const STEP_LABEL = { gain: 'Level', 'masking-eq': 'EQ cut', master: 'Master' } as const

/** Signed level without unit, typographic minus: "0.0", "+1.5", "−4.0". */
const dbNum = (v: number): string => {
  const t = Math.abs(v).toFixed(1)
  return v < 0 && t !== '0.0' ? `−${t}` : v > 0 && t !== '0.0' ? `+${t}` : t
}

/** L3: "Level · Audio 1: 0.0 → −4.0 dB" (kind · track: from → to dB). */
export const mixStepLabel = (kind: keyof typeof STEP_LABEL, track: string, fromDb: number, toDb: number): string =>
  `${STEP_LABEL[kind]} · ${track}: ${dbNum(fromDb)} → ${dbNum(toDb)} dB`

/**
 * Mix assistant (AU-mix-tools: MX-11 gain staging, MX-12 masking, MX-13 assistant). Suggestions come from level analysis
 * that is already held in memory; nothing is applied until you press Apply, which is ONE undo step ("Apply mix suggestions").
 * Local only: no audio or analysis leaves the app, and there is no cloud option here. Mounted under Mixer › Tools.
 */
export function MixAssistant({ section }: { section: MusicSection }): React.JSX.Element {
  const [target, setTarget] = useState<MixTarget>('neutral')
  const [skip, setSkip] = useState<ReadonlySet<string>>(new Set())
  const [status, setStatus] = useState<string | null>(null)
  const version = useDecodedMixAnalysisVersion()

  useEffect(
    () =>
      registerCommands({
        'music.mixAssistant': {
          run: () => {
            window.dispatchEvent(new CustomEvent('mm-open-mixer-tools'))
            document.querySelector<HTMLElement>('[data-testid="mix-assistant"] .monitor-box-head')?.scrollIntoView({ block: 'start' })
          }
        }
      }),
    []
  )

  // Harness hook (only reachable through the test-hooks-gated `__mmMixTools` global): which media ids to feed.
  useEffect(() => {
    setMixToolsMediaIds(() => section.tracks.flatMap((t) => (t.clips ?? []).map((c) => c.media.id)))
    return () => setMixToolsMediaIds(null)
  }, [section])

  // M2: after Apply / Undo the confirmation sits right under the Target hint; bring it into view in the docked pane.
  const statusRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (status) statusRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [status])

  const measures = useMemo(
    () => measureTracks(section, decodedMixAnalysis()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [section, version]
  )
  const analysed = measuredCount(measures)
  const plan = useMemo(
    () => planMixTools(measures, { target }, () => crypto.randomUUID()),
    [measures, target]
  )
  const trackName = new Map(measures.map((m) => [m.trackId, m.name]))
  const chosen = plan.steps.filter((s) => !skip.has(s.id))
  const canUndo = scopedUndoLabel('music') === APPLY_LABEL

  const apply = (): void => {
    const cmd = mixPlanToCommand(plan, new Set(chosen.map((s) => s.id)))
    if (!cmd) return
    const refused = musicCommand(cmd)
    setStatus(
      refused
        ? `Not applied: ${refused}`
        : `Applied ${chosen.length} suggestion${chosen.length === 1 ? '' : 's'} as one step. Play to listen; Undo (or Ctrl+Z) takes it back.`
    )
    setSkip(new Set())
  }
  const undo = (): void => {
    if (undoScope('music')) setStatus('Mix suggestions undone.')
  }

  return (
    <div className="monitor-speakers" data-testid="mix-assistant" role="group" aria-label="Mix assistant">
      <h5 className="mx-cap monitor-box-head">
        Mix assistant
        <InfoTip topic="Mix assistant">
          Suggests a fader level for each track so its loudest material leaves headroom for the chosen target, an EQ cut on
          the supporting track where two tracks compete in the same frequency band, and a master level. It uses level analysis
          that is already held in memory. Apply makes ONE undo step; nothing changes until then. Everything stays on this
          computer: no audio or analysis is sent anywhere.
        </InfoTip>
      </h5>

      <SegmentedControl
        showLabel
        label="Target"
        items={TARGETS}
        value={target}
        onChange={(id) => {
          setTarget(id as MixTarget)
          setSkip(new Set())
        }}
      />
      {analysed > 0 && (
        <p className="muted small" data-testid="mix-assistant-target">
          Peaks near {MIX_TARGETS[target].peakDb} dBFS · average near {MIX_TARGETS[target].rmsDb} dBFS
        </p>
      )}

      {/* M2: confirmation and Apply / Undo directly under the Target hint, above the step list */}
      {status && (
        <p ref={statusRef} className="muted small" role="status" data-testid="mix-assistant-status">
          {status}
        </p>
      )}
      {plan.steps.length > 0 && (
        <Button data-testid="mix-assistant-apply" kind="primary" disabled={chosen.length === 0} onClick={apply} title="Apply the ticked suggestions as one undo step">
          Apply suggestions
        </Button>
      )}
      {canUndo && (
        <Button data-testid="mix-assistant-undo" onClick={undo} title="Take back the last Apply mix suggestions step">
          Undo suggestions
        </Button>
      )}

      {analysed === 0 ? (
        // M1: honest empty state; no instruction to an action this build does not have, no always-disabled buttons
        <p className="muted small" role="status" data-testid="mix-assistant-none">
          Suggestions need track level analysis, which this build cannot run yet.
        </p>
      ) : plan.steps.length === 0 ? (
        <p className="muted small" role="status" data-testid="mix-assistant-ok">
          The {analysed} analysed track{analysed === 1 ? ' is' : 's are'} already within the {target} target: no change suggested.
        </p>
      ) : (
        <ul className="mx-list refmatch-moves" data-testid="mix-assistant-steps">
          {plan.steps.map((s) => (
            <li key={s.id} className="refmatch-move" data-testid={`mix-assistant-step-${s.id}`}>
              <Checkbox
                label={mixStepLabel(s.kind, trackName.get(s.trackId) ?? 'Master', s.fromDb, s.toDb)}
                checked={!skip.has(s.id)}
                title={s.explain}
                onChange={(on) =>
                  setSkip((p) => {
                    const n = new Set(p)
                    if (on) n.delete(s.id)
                    else n.add(s.id)
                    return n
                  })
                }
              />
              <InfoTip topic={s.id}>{s.explain}</InfoTip>
            </li>
          ))}
        </ul>
      )}

      {plan.masking.length > 0 && (
        <p className="muted small" data-testid="mix-assistant-masking">
          {plan.masking.length} masking overlap{plan.masking.length === 1 ? '' : 's'} found (strongest near {Math.round(plan.masking[0]!.hz)} Hz).
        </p>
      )}
    </div>
  )
}
