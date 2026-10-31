import { outputPlaces, targetProblem, targetResult, type OutputTarget } from '../../../shared/outputTarget'
import { useLibrary } from '../store/library'

export { NO_LIBRARY, defaultTarget, libraryChoice, targetProblem, type OutputTarget } from '../../../shared/outputTarget'

const TOP = '\u0000top'

/** Normal file, Library folder, or both, with the protection the result will have. */
export function OutputDestination({
  value,
  onChange,
  fileLabel,
  protectedProject = false
}: {
  value: OutputTarget
  onChange: (t: OutputTarget) => void
  /** Where the normal file goes, e.g. "the output folder". */
  fileLabel: string
  protectedProject?: boolean
}): React.JSX.Element {
  const lib = useLibrary()
  const list = lib?.exists ? outputPlaces(lib) : []
  const place = list.find((p) => p.id === value.folderId)
  const problem = targetProblem(value, lib, protectedProject)
  const set = (patch: Partial<OutputTarget>): void => onChange({ ...value, ...patch })

  return (
    <div className="output-dest" role="group" aria-label="Where the finished files go">
      <label className="check">
        <input type="checkbox" checked={value.keepFile} onChange={() => set({ keepFile: !value.keepFile })} />
        Save normal files in {fileLabel}
      </label>
      <label className="check" title={lib?.exists ? undefined : 'Set up a Library first (Library tab).'}>
        <input type="checkbox" disabled={!lib?.exists} checked={value.library} onChange={() => set({ library: !value.library })} />
        Add to the Library
      </label>
      {value.library && lib?.exists && (
        <select aria-label="Library folder" value={value.folderId ?? TOP} onChange={(e) => set({ folderId: e.target.value === TOP ? null : e.target.value })}>
          {list.map((p) => (
            <option key={p.id ?? TOP} value={p.id ?? TOP} disabled={p.locked || (protectedProject && !p.encrypted)}>
              {p.label} — {p.locked ? 'locked' : p.encrypted ? 'encrypted' : 'unencrypted'}
            </option>
          ))}
        </select>
      )}
      <p className="muted small" role="status">
        Result: {targetResult(value, place, fileLabel)}
      </p>
      {value.library && place?.encrypted && value.keepFile && !problem && (
        <p className="warn-text small">The normal file is not encrypted. Untick “Save normal files” to keep only the encrypted copy.</p>
      )}
      {problem && <p className="warn-text small">{problem}</p>}
    </div>
  )
}
