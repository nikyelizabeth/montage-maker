import { useEffect, useMemo, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { MIX_TARGETS, mixPlanToCommand, planMixTools, type MixTarget } from '../../../../shared/music/mixTools'
import { measureTracks, measuredCount } from '../../../../shared/music/mixToolsMeasure'
import { Button, Checkbox, SegmentedControl } from '../../ui'
import { InfoTip } from '../InfoTip'
import { musicCommand } from '../../store/musicEdits'
import { registerCommands } from '../../store/commands'
import { scopedUndoLabel, undoScope } from '../../store/project'
import { decodedMixAnalysis, useDecodedMixAnalysisVersion } from './MixAssistantData'

const APPLY_LABEL = 'Apply mix suggestions'

const TARGETS = [
  { id: 'neutral', label: 'Neutral', title: 'Peaks near -6 dBFS, average near -20 dBFS' },
  { id: 'speech', label: 'Speech', title: 'Peaks near -3 dBFS, average near -18 dBFS' },
  { id: 'music', label: 'Music', title: 'Peaks near -6 dBFS, average near -18 dBFS' },
  { id: 'loud', label: 'Loud', title: 'Peaks near -3 dBFS, average near -14 dBFS' }
]

const STEP_LABEL = { gain: 'Level', 'masking-eq': 'EQ cut', master: 'Master' } as const

const dbText =(v: number): string => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`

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
            document.querySelector<HTMLElement>('[data-testid="mix-assistant"]')?.scrollIntoView({ block: 'nearest' })
          }
        }
      }),
    []
  )

  // Harness hook: lets an in-app check learn which media ids to feed with analysis (ids only; no audio, no paths).
  useEffect(() => {
    const hook = (window as unknown as { __mmMixTools?: Record<string, unknown> }).__mmMixTools
    if (hook) hook.mediaIds = () => section.tracks.flatMap((t) => (t.clips ?? []).map((c) => c.media.id))
  }, [section])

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
        : `Applied ${chosen.length} suggestion${chosen.length === 1 ? '' : 's'} as one step. Play to listen; Undo (or Ctrl Z) takes it back.`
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
      <p className="muted small" data-testid="mix-assistant-target">
        Peaks near {MIX_TARGETS[target].peakDb} dBFS · average near {MIX_TARGETS[target].rmsDb} dBFS
      </p>

      {analysed === 0 ? (
        <p className="muted small" role="status" data-testid="mix-assistant-none">
          No track levels are available yet: analyse the clips first, then suggestions appear here.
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
                label={`${STEP_LABEL[s.kind]}: ${trackName.get(s.trackId) ?? 'Master'} ${dbText(s.fromDb)} → ${dbText(s.toDb)}`}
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

      <Button data-testid="mix-assistant-apply" kind="primary" disabled={chosen.length === 0} onClick={apply} title="Apply the ticked suggestions as one undo step">
        Apply suggestions
      </Button>
      <Button data-testid="mix-assistant-undo" disabled={!canUndo} onClick={undo} title="Take back the last Apply mix suggestions step">
        Undo suggestions
      </Button>
      {status && (
        <p className="muted small" role="status" data-testid="mix-assistant-status">
          {status}
        </p>
      )}
    </div>
  )
}
