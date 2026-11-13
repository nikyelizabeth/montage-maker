import { useState } from 'react'
import { NOTES_MAX } from '../../../shared/montage/notes'
import { setNotes } from '../store/notesEdits'
import { useProjectState } from '../store/project'
import { writeProtectedClipboard } from '../store/protectedClipboard'

/**
 * Notes section of the Inspector (ED-NOTES): free planning/production text saved with the project (and encrypted with it).
 * Editing is the `project.notes.set` operation (undo/redo). Copy and "Save as .txt…" are explicit actions; the text is never
 * exported into the video and never shown in titles, tooltips, recents or the Library.
 */
export function NotesPanel({ editable = true }: { editable?: boolean }): React.JSX.Element {
  const { project, protection } = useProjectState()
  const text = project.notes ?? ''
  const [msg, setMsg] = useState('')
  const sensitive = protection !== null

  const copy = async (): Promise<void> => {
    if (sensitive) {
      if (!window.confirm('This project is protected. The copied notes will be readable by anything that can read the clipboard until they are cleared. Copy anyway?')) return
      const r = await writeProtectedClipboard(text)
      if (!r.ok) {
        setMsg(r.reason === 'blocked' ? 'Copying out of protected projects is blocked in Settings → Privacy & security.' : 'Could not copy the notes.')
        return
      }
      setMsg('Notes copied (cleared from the clipboard after the Security timeout, and on lock).')
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      setMsg('Notes copied.')
    } catch {
      setMsg('Could not copy the notes.')
    }
  }
  const save = async (): Promise<void> => {
    if (sensitive && !window.confirm('This project is protected. A .txt file of the notes is NOT encrypted. Save it anyway?')) return
    const file = await window.api.saveNotesText(text).catch(() => null)
    if (file) setMsg(`Notes saved: ${file}`)
  }

  return (
    <div className="settings">
      <textarea
        aria-label="Project notes"
        value={text}
        disabled={!editable}
        maxLength={NOTES_MAX}
        rows={10}
        spellCheck
        placeholder="Planning and production notes for this project. They are saved with the project (encrypted if it is protected) and are not part of the exported video."
        style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <button disabled={!text} onClick={() => void copy()} title="Copy the notes to the clipboard">
          Copy
        </button>
        <button disabled={!text} onClick={() => void save()} title="Save the notes as a plain text file">
          Save as .txt…
        </button>
        <span style={{ color: 'var(--muted)' }}>{text.length.toLocaleString()} / {NOTES_MAX.toLocaleString()}</span>
      </div>
      {sensitive && <p style={{ color: 'var(--muted)' }}>This project is protected: the notes are encrypted with it, but a copy or a .txt file is not.</p>}
      {msg && <p role="status">{msg}</p>}
    </div>
  )
}
