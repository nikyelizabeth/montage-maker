import { useCallback, useEffect, useState } from 'react'
import { Button, Checkbox, ErrorNotice, Notice, Section, Select, TextField } from '../../ui'
import { liveService } from '../../store/liveService'
import type { LiveScheduleDoc, LiveScheduleEntry } from '../../../../shared/live/schedule'
import { newLiveExecutionId } from '../../../../shared/live/schedule'

/**
 * Scheduled streams/recordings (SF-28). Dark behind `liveStudio`. Consent is required to save.
 * Fires reuse the Go Live / program-start path in main — this panel never opens a socket itself.
 */
const emptyDoc = (): LiveScheduleDoc => ({ formatVersion: 1, updatedAt: 0, revision: 0, entries: [] })

export function SchedulePanel({ serverUrl }: { serverUrl: string }): React.JSX.Element {
  const [doc, setDoc] = useState<LiveScheduleDoc>(emptyDoc)
  const [name, setName] = useState('Scheduled stream')
  const [kind, setKind] = useState<'stream' | 'record'>('stream')
  const [whenLocal, setWhenLocal] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const r = (await liveService.scheduleList()) as { doc?: LiveScheduleDoc; state?: string; error?: string }
    if (r.doc) setDoc(r.doc)
    if (r.state === 'locked') setError('Montage Mirage is locked.')
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const save = async (): Promise<void> => {
    setError(null)
    setNotice(null)
    if (!consent) { setError('Confirm you want this schedule to run.'); return }
    const at = whenLocal.trim() ? Date.parse(whenLocal) : NaN
    if (!Number.isFinite(at)) { setError('Pick a valid start time.'); return }
    const entry: Partial<LiveScheduleEntry> = {
      id: `sch-${Date.now().toString(36)}`,
      executionId: newLiveExecutionId(),
      name,
      kind,
      atMs: at,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      profileId: 'main',
      serverUrl: kind === 'stream' ? serverUrl.trim() : '',
      consent: true,
      missedRunPolicy: 'skip',
      status: 'scheduled',
      cancelled: false,
      graceMs: 5 * 60 * 1000
    }
    const r = (await liveService.scheduleUpsert(entry, doc.revision, true)) as { ok: boolean; error?: string; doc?: LiveScheduleDoc }
    if (!r.ok) { setError(r.error ?? 'Could not save the schedule.'); return }
    if (r.doc) setDoc(r.doc)
    setNotice('Schedule saved.')
    setConsent(false)
  }

  const cancel = async (id: string): Promise<void> => {
    setError(null)
    const r = (await liveService.scheduleCancel(id, true)) as { ok: boolean; error?: string; doc?: LiveScheduleDoc }
    if (!r.ok) { setError(r.error ?? 'Could not cancel.'); return }
    if (r.doc) setDoc(r.doc)
    setNotice('Schedule cancelled.')
  }

  return (
    <Section title="Schedule">
      <div data-testid="live-schedule-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <TextField label="Name" value={name} onChange={setName} data-testid="live-schedule-name" />
        <Select
          label="Kind"
          value={kind}
          testId="live-schedule-kind"
          onChange={(v) => setKind(v === 'record' ? 'record' : 'stream')}
          options={[
            { value: 'stream', label: 'Stream (Go Live)' },
            { value: 'record', label: 'Record program' }
          ]}
        />
        <TextField
          label="Start (local time)"
          type="datetime-local"
          value={whenLocal}
          onChange={setWhenLocal}
          data-testid="live-schedule-when"
        />
        <Checkbox
          label="I confirm this schedule may start at that time (same consent as Go Live / Record)"
          checked={consent}
          onChange={setConsent}
          testId="live-schedule-consent"
        />
        <Button kind="primary" data-testid="live-schedule-save" onClick={() => void save()}>Save schedule</Button>
        {doc.entries.length === 0 ? <span className="ui-hint">No schedules yet.</span> : (
          <ul data-testid="live-schedule-list" style={{ margin: 0, paddingLeft: 18 }}>
            {doc.entries.map((e) => (
              <li key={e.id} data-testid={`live-schedule-row-${e.id}`}>
                {e.name} · {e.kind} · {e.status} · {new Date(e.atMs).toLocaleString()}
                {e.status === 'scheduled' || e.status === 'armed' ? (
                  <Button data-testid={`live-schedule-cancel-${e.id}`} onClick={() => void cancel(e.id)}>Cancel</Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {notice ? <Notice>{notice}</Notice> : null}
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
      </div>
    </Section>
  )
}
