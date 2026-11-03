import type { AfterExport } from '../store/afterExport'

export function AfterExportPicker({ value, onChange }: { value: AfterExport; onChange: (v: AfterExport) => void }): React.JSX.Element {
  return (
    <label className="field" title="Closing a project is not quitting the app. Only a finished export triggers it, and only for the project it was started from; a failed or cancelled export never closes anything.">
      <span>When the export finishes</span>
      <select value={value} onChange={(e) => onChange(e.target.value as AfterExport)}>
        <option value="keep">Keep the project open</option>
        <option value="close">Save and close this project</option>
        <option value="ask">Ask me</option>
      </select>
    </label>
  )
}
