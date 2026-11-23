import { INSERT_PARAMS, NOTE_VALUE_LABELS, convDecayEnvelope, fullParams, type MusicInsert } from '../../../../../shared/audioInserts'
import { convIrState } from '../../../../../shared/music/convIr'
import { isDynamics, noteMs, reverbEnvelope, transferCurve, transferDb, type DynamicsType } from '../../../../../shared/music/dynamicsCurve'
import { readMusic } from '../../../../../shared/music/model'
import type { MusicSource } from '../../../../../shared/music/sources'
import { getState as getProjectState } from '../../../store/project'
import { formatParam } from './insertEditorModel'
import { MultibandVisual } from './multibandVisual'

/**
 * Read-only drawings above a built-in effect's controls: the transfer curve and gain-reduction meter of compressor, gate and
 * limiter, the synced time of delay / chorus / flanger at the project tempo, and the decay envelope of the reverb. Values
 * are edited with the controls below; these only show what they mean.
 */
const W = 160
const H = 160
const LO = -60
const xy = (db: number): number => ((Math.min(0, Math.max(LO, db)) - LO) / -LO) * W

const at = (ins: MusicInsert, key: string): number => fullParams(ins.type, ins.params)[INSERT_PARAMS[ins.type].findIndex((p) => p.key === key)]

/**
 * Gain reduction (dB, <= 0) from the engine. Null/undefined = no live reading (engine not running, or no reading for this
 * insert): the meter shows an empty state instead of a made-up value.
 */
function GrMeter({ grDb }: { grDb: number | null | undefined }): React.JSX.Element {
  const live = typeof grDb === 'number' && Number.isFinite(grDb)
  const db = live ? Math.max(-24, Math.min(0, grDb)) : 0
  return (
    <div className="fx-gr" data-testid="fx-gr" data-live={live || undefined}>
      <span className="fx-gr-label">GR</span>
      {live ? (
        <meter className="fx-gr-bar" min={0} max={24} value={-db} aria-label={`Gain reduction ${(-db).toFixed(1)} dB`} />
      ) : (
        <span className="fx-gr-none" title="No live gain-reduction reading" aria-label="No live gain-reduction reading">–</span>
      )}
      {live ? <span className="fx-gr-value">{db.toFixed(1)} dB</span> : null}
    </div>
  )
}

function Transfer({ ins, grDb }: { ins: MusicInsert & { type: DynamicsType }; grDb?: number | null }): React.JSX.Element {
  const params = fullParams(ins.type, ins.params)
  const pts = transferCurve(ins.type, params, LO, 0, 121)
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${xy(p.inDb).toFixed(1)},${(H - xy(p.outDb)).toFixed(1)}`).join(' ')
  const thrKey = ins.type === 'limiter' ? 'ceiling' : 'threshold'
  const thr = at(ins, thrKey)
  const unit = ins.type === 'limiter' && at(ins, 'mode') === 1 ? 'dBTP' : 'dBFS'
  const desc = ins.type === 'limiter'
    ? `Ceiling ${thr.toFixed(1)} ${unit}`
    : `Threshold ${thr.toFixed(1)} dB: ${(-12 + thr).toFixed(0)} dB in gives ${transferDb(ins.type, params, -12 + thr).toFixed(1)} dB out`
  return (
    <div className="fx-dyn">
      <svg className="fx-dyn-curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Transfer curve. ${desc}`} data-testid="fx-transfer" data-path={path}>
        {[-48, -36, -24, -12].map((d) => (
          <g key={d}>
            <line className="fx-eq-grid" x1={xy(d)} x2={xy(d)} y1={0} y2={H} />
            <line className="fx-eq-grid" x1={0} x2={W} y1={H - xy(d)} y2={H - xy(d)} />
          </g>
        ))}
        <line className="fx-dyn-unity" x1={0} y1={H} x2={W} y2={0} />
        <line className="fx-dyn-thr" x1={xy(thr)} x2={xy(thr)} y1={0} y2={H} />
        <path className="fx-eq-line" d={path} />
        <text className="fx-eq-axis" x={2} y={10}>out</text>
        <text className="fx-eq-axis" x={W - 14} y={H - 3}>in</text>
      </svg>
      <span className="fx-dyn-unit">{ins.type === 'limiter' ? unit : 'dB'}</span>
      <GrMeter grDb={grDb} />
    </div>
  )
}

/** "1/8 = 250 ms at 120 BPM" for a synced delay; one LFO cycle per note for chorus / flanger. */
export function syncReadout(ins: MusicInsert, bpm: number | null | undefined): string | null {
  if (ins.type !== 'delay' && ins.type !== 'chorus' && ins.type !== 'flanger' && ins.type !== 'phaser' && ins.type !== 'autoFilter') return null
  if (at(ins, 'sync') !== 1) return null
  const note = at(ins, 'note')
  const ms = noteMs(note, bpm)
  const name = NOTE_VALUE_LABELS[Math.round(note)] ?? ''
  if (ms === null) return ins.type === 'delay' ? `${name}: no project tempo, Time is used` : `${name}: no project tempo, Rate is used`
  const len = ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms.toFixed(ms < 100 ? 1 : 0)} ms`
  return ins.type === 'delay' ? `${name} = ${len} at ${Number(bpm!.toFixed(2))} BPM` : `1 cycle per ${name} = ${len} at ${Number(bpm!.toFixed(2))} BPM`
}

/**
 * What the de-esser does with its settings, in one short line ("listen" says the output is only the detector band). Values use
 * the knobs' own formatter so the readout and the knob show the same text.
 */
export function deEssReadout(ins: MusicInsert): string {
  const fmt = (key: string): string => formatParam(INSERT_PARAMS.deEsser.find((p) => p.key === key)!, at(ins, key))
  const f = fmt('freq')
  if (at(ins, 'listen') === 1) return `Listening to the detector: only the sound above ${f} plays`
  if (at(ins, 'mode') === 1) return `Turns the whole signal down by up to ${fmt('range')} when the highs above ${f} pass ${fmt('threshold')}`
  return `Cuts the highs above ${f} by up to ${fmt('range')} when they pass ${fmt('threshold')}`
}

/** De-esser: the readout plus the same live gain-reduction meter as the dynamics editors. */
function DeEss({ ins, grDb }: { ins: MusicInsert; grDb?: number | null }): React.JSX.Element {
  return (
    <div className="fx-dyn fx-deess">
      <p className="fx-readout" data-testid="fx-deess">{deEssReadout(ins)}</p>
      <GrMeter grDb={grDb} />
    </div>
  )
}

function Decay({ ins }: { ins: MusicInsert }): React.JSX.Element {
  const pre = at(ins, 'predelay')
  const decay = at(ins, 'decay')
  const env = reverbEnvelope(pre, decay)
  if (!env) return <p className="fx-readout" data-testid="fx-decay-none">Tail length follows Size</p>
  const span = Math.max(0.5, env[env.length - 1].t * 1.1)
  const x = (t: number): number => (t / span) * W
  const y = (db: number): number => (-db / 60) * (H / 2 - 8) + 4
  const path = env.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.db).toFixed(1)}`).join(' ')
  return (
    <svg className="fx-decay" viewBox={`0 0 ${W} ${H / 2}`} preserveAspectRatio="none" role="img" data-testid="fx-decay" aria-label={`Decay: ${pre.toFixed(0)} ms pre-delay, then 60 dB down after ${decay.toFixed(2)} s`}>
      <line className="fx-eq-grid" x1={0} x2={W} y1={y(-60)} y2={y(-60)} />
      <path className="fx-eq-line" d={path} />
      {/* Same number as the Decay time knob, in the empty top-right corner so the tail line never crosses it */}
      <text className="fx-eq-axis" data-testid="fx-decay-label" x={W - 4} y={12} textAnchor="end">RT60 {decay.toFixed(2)} s</text>
    </svg>
  )
}

/** Project sources for the decay label when the caller did not pass them (the strip's editor). */
function projectSources(): MusicSource[] {
  const r = readMusic(getProjectState().project.music)
  return r.status === 'ok' ? r.section.sources ?? [] : []
}

/**
 * Plain decay for a usable own-file IR: silent through pre-delay, then a straight fall to -60 dB at the file length.
 * The renderer never reads the file; length comes from the project source metadata.
 */
function userIrDecay(predelayMs: number, fileSeconds: number): { points: { t: number; db: number }[]; seconds: number } {
  const pre = Math.min(200, Math.max(0, predelayMs)) / 1000
  const seconds = Math.max(0.01, fileSeconds)
  return {
    points: [
      { t: 0, db: -60 },
      { t: pre, db: -60 },
      { t: pre, db: 0 },
      { t: pre + seconds, db: -60 }
    ],
    seconds
  }
}

/**
 * Convolution reverb decay: when a usable own file plays, label and draw that file's length; otherwise the built-in space
 * (also when Own file is chosen but falls back).
 */
function ConvDecay({ ins, sources }: { ins: MusicInsert; sources: readonly MusicSource[] }): React.JSX.Element {
  const pre = at(ins, 'predelay')
  const st = convIrState(ins, { sources: [...sources] })
  if (st.kind === 'user') {
    const { points, seconds } = userIrDecay(pre, st.source.duration)
    const span = Math.max(0.5, points[points.length - 1]!.t * 1.1)
    const x = (t: number): number => (t / span) * W
    const y = (db: number): number => (-db / 60) * (H / 2 - 8) + 4
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.db).toFixed(1)}`).join(' ')
    const name = st.source.name
    return (
      <svg className="fx-decay" viewBox={`0 0 ${W} ${H / 2}`} preserveAspectRatio="none" role="img" data-testid="fx-conv-decay" data-ir-kind="user" aria-label={`${name}: ${pre.toFixed(0)} ms pre-delay, impulse response ${seconds.toFixed(2)} s long`}>
        <line className="fx-eq-grid" x1={0} x2={W} y1={y(-60)} y2={y(-60)} />
        <path className="fx-eq-line" d={path} />
        <text className="fx-eq-axis" data-testid="fx-conv-label" x={W - 4} y={12} textAnchor="end">{name} · {seconds.toFixed(2)} s</text>
      </svg>
    )
  }
  const irIndex = at(ins, 'ir')
  const { points, rt60, seconds } = convDecayEnvelope(pre, irIndex, at(ins, 'trim'))
  const irName = INSERT_PARAMS.convReverb[0]!.stepLabels?.[Math.round(irIndex)] ?? ''
  const span = Math.max(0.5, points[points.length - 1]!.t * 1.1)
  const x = (t: number): number => (t / span) * W
  const y = (db: number): number => (-db / 60) * (H / 2 - 8) + 4
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.db).toFixed(1)}`).join(' ')
  return (
    <svg className="fx-decay" viewBox={`0 0 ${W} ${H / 2}`} preserveAspectRatio="none" role="img" data-testid="fx-conv-decay" data-ir-kind={st.kind} aria-label={`${irName}: ${pre.toFixed(0)} ms pre-delay, 60 dB down after ${rt60.toFixed(2)} s, impulse response ${seconds.toFixed(2)} s long`}>
      <line className="fx-eq-grid" x1={0} x2={W} y1={y(-60)} y2={y(-60)} />
      <path className="fx-eq-line" d={path} />
      <text className="fx-eq-axis" data-testid="fx-conv-label" x={W - 4} y={12} textAnchor="end">{irName} · {seconds.toFixed(1)} s</text>
    </svg>
  )
}

export function FxVisual({ ins, bpm, grDb, sources }: {
  ins: MusicInsert
  /** Project tempo at the playhead (null = none). */
  bpm?: number | null
  /** Live gain reduction in dB (<= 0); absent = no reading. */
  grDb?: number | null
  /** Section sources (for the convolution IR label); defaults to the open project's. */
  sources?: readonly MusicSource[]
}): React.JSX.Element | null {
  if (isDynamics(ins.type)) return <Transfer ins={ins as MusicInsert & { type: DynamicsType }} grDb={grDb} />
  if (ins.type === 'reverb') return <Decay ins={ins} />
  if (ins.type === 'convReverb') return <ConvDecay ins={ins} sources={sources ?? projectSources()} />
  if (ins.type === 'deEsser') return <DeEss ins={ins} grDb={grDb} />
  if (ins.type === 'multiband') return <MultibandVisual ins={ins} meter={<GrMeter grDb={grDb} />} />
  const sync = syncReadout(ins, bpm)
  return sync ? <p className="fx-readout" data-testid="fx-sync">{sync}</p> : null
}
