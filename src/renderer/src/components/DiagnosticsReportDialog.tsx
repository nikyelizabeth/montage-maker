import { useState } from 'react'
import { Button, Checkbox, Dialog, TextField } from '../ui'
import { t } from '../store/i18n'

type Entry = { name: string; bytes: number; text?: string; binary: boolean }

/**
 * Shared review-then-save dialog for the local diagnostics report (PQ-1) and "Send feedback" (PQ-6).
 * Nothing is uploaded; the user saves a zip and shares it themselves. With `feedback` set the dialog also asks for a note
 * and offers an optional screenshot (off by default; hidden where the profile or project is protected).
 */
export function DiagnosticsReportDialog({ title, intro, onClose, feedback }: {
  title: string
  intro: React.ReactNode
  onClose: () => void
  feedback?: { workspace: string; screenshotAllowed: boolean }
}): React.JSX.Element {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [screenshot, setScreenshot] = useState(false)
  const review = (): void => {
    setError(null)
    const arg = feedback ? { note, workspace: feedback.workspace, screenshot: feedback.screenshotAllowed && screenshot } : undefined
    void window.api.diagnostics.bundlePreview(arg).then(setEntries).catch(() => setError('The report could not be prepared.'))
  }
  const save = (): void => {
    void window.api.diagnostics.bundleSave().then((p) => { if (p) setSaved(p) }).catch(() => setError('The report could not be saved.'))
  }
  const kind = (e: Entry): string => (e.name === 'screenshot.png' ? ', screenshot' : e.binary ? ', crash dump' : '')
  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={
        <>
          {!entries && <Button onClick={review}>{feedback ? 'Review what will be saved' : 'Review diagnostics report'}</Button>}
          {entries && !saved && <Button onClick={() => setEntries(null)}>{t('feedback.back')}</Button>}
          {entries && !saved && <Button onClick={save}>{feedback ? 'Save feedback…' : 'Save diagnostics report…'}</Button>}
          <Button autoFocus onClick={onClose}>Close</Button>
        </>
      }
    >
      {intro}
      {feedback && !entries && <>
        <TextField label={t('feedback.note')} value={note} maxLength={1000} onChange={setNote} />
        {feedback.screenshotAllowed && <Checkbox label={t('feedback.screenshot')} checked={screenshot} onChange={setScreenshot} />}
      </>}
      {entries && <div>
        <p>This is everything the {feedback ? 'feedback file' : 'report'} contains. Nothing is uploaded; you choose whether to share the file.</p>
        <div style={{ maxHeight: 260, overflow: 'auto' }}>
          {entries.map((e) => <details key={e.name}>
            <summary>{e.name} ({e.bytes.toLocaleString()} bytes{kind(e)})</summary>
            {e.text !== undefined && <pre style={{ whiteSpace: 'pre-wrap', fontSize: 'var(--font-xs)' }}>{e.text || '(empty)'}</pre>}
          </details>)}
        </div>
      </div>}
      {saved && <p role="status">Saved. You can attach that file if you contact support.</p>}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
