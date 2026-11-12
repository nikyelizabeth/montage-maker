import { useEffect } from 'react'
import { MODE_LABELS, verifiedEncoders, type OutputQuality } from '../../../shared/perf'
import { folderNotes, folderProblem, type LibrarySetup } from '../../../shared/setup'
import type { UiPrefs } from '../../../shared/types'
import { useFolderCheck } from '../store/setupFolderCheck'
import { usePerfSnapshot } from '../store/perfSnapshot'
import { Benchmark } from './PerformanceDialog'
import { formatBytes } from './StorageDialog'

export function FolderRow({
  label,
  value,
  fallback,
  use,
  changed,
  onPick,
  onReset,
  onBlocked
}: {
  label: string
  /** null: the default place, described by `fallback`. */
  value: string | null
  fallback: string
  use: 'output' | 'projects'
  changed: boolean
  onPick: () => void
  onReset?: () => void
  onBlocked: (blocked: boolean) => void
}): React.JSX.Element {
  const check = useFolderCheck(value)
  const problem = check ? folderProblem(check) : null
  const blocked = changed && !!problem
  useEffect(() => onBlocked(blocked), [blocked, onBlocked])
  return (
    <div className="setup-folder">
      <div className="row">
        <strong>{label}</strong>
        <button title="Picks another folder. Write access and free space are checked; nothing is saved until you click Apply." onClick={onPick}>
          Choose…
        </button>
        {onReset && value !== null && (
          <button className="link small" title={`Goes back to the default: ${fallback}`} onClick={onReset}>
            use default
          </button>
        )}
      </div>
      <code className="path" title={value ?? fallback}>
        {value ?? fallback}
      </code>
      {problem && <p className={blocked ? 'warn' : 'warn-text small'}>{problem}</p>}
      {check && !problem && check.free != null && <span className="muted small">{formatBytes(check.free)} free on that drive</span>}
      {check && folderNotes(check, use).map((n) => <p key={n} className="muted small">{n}</p>)}
    </div>
  )
}

const MODE_TEXT: Record<UiPrefs['startMode'], string> = { last: 'The mode I used last', quick: 'Quick Mode', advanced: 'Advanced Mode' }
const MODE_TIPS: Record<UiPrefs['startMode'], string> = {
  last: 'Opens in whichever of Quick or Advanced Mode you used last',
  quick: 'Always opens in Quick Mode: add media, pick a layout and length, export',
  advanced: 'Always opens in Advanced Mode, with the timeline, scenes, effects, text and overlays'
}

export function StartMode({ value, onChange }: { value: UiPrefs['startMode']; onChange: (v: UiPrefs['startMode']) => void }): React.JSX.Element {
  return (
    <fieldset className="setup-choices">
      <legend>Open Video Studio in</legend>
      {(Object.keys(MODE_TEXT) as UiPrefs['startMode'][]).map((m) => (
        <label key={m} className="check" title={MODE_TIPS[m]}>
          <input type="radio" name="setup-start" checked={value === m} onChange={() => onChange(m)} />
          {MODE_TEXT[m]}
        </label>
      ))}
    </fieldset>
  )
}

export const LIBRARY_CHOICES: { id: LibrarySetup; label: string; help: string }[] = [
  { id: 'keep', label: 'Decide later', help: 'Nothing changes now. The Library tab has everything below when you want it.' },
  { id: 'plain', label: 'Unencrypted Library', help: 'Media is remembered where it is or copied into the Library folder, unencrypted.' },
  {
    id: 'mixed',
    label: 'Unencrypted, with protected folders',
    help: 'Most of the Library is unencrypted; protected folders keep encrypted copies. You choose which folders are protected.'
  },
  {
    id: 'encrypted',
    label: 'Everything encrypted',
    help: 'Everything in the Library (items, names, tags, folders) is encrypted with one password. While locked, nothing in it can be seen.'
  }
]

/** The existing hardware detection, in brief, and the optional benchmark. */
export function HardwareAndBenchmark({ quality }: { quality: OutputQuality }): React.JSX.Element {
  const snap = usePerfSnapshot()
  if (!snap) return <p className="muted small">Reading hardware…</p>
  const hw = snap.hardware
  const enc = verifiedEncoders(hw)
  return (
    <>
    <div className="setup-hw small">
      <div>
        {hw.cpuModel} · {hw.logicalCores} threads · {formatBytes(hw.totalRamBytes)} memory
      </div>
      {hw.gpus.map((g) => (
        <div key={g.index}>{g.name}</div>
      ))}
      <div className="muted">
        {hw.state !== 'ready'
          ? 'Testing encoders… (the processor is used until this finishes)'
          : enc.length
            ? `Hardware video encoding that passed its test here: ${enc.map((t) => t.label).join(', ')}.`
            : 'Video is encoded on the processor (no hardware encoder passed its test here).'}
      </div>
    </div>
    <Benchmark hwReady={hw.state === 'ready'} quality={quality} />
    </>
  )
}
