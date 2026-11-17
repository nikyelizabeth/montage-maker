import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge, Button, Dialog, IconButton, Notice, ProgressBar, Select, TextField } from '../ui'
import { dataDisc } from '../store/burnDataDisc'
import { formatBytes } from '../../../shared/jobCleanup'

/**
 * Burn to disc (R12b): files and folders to a blank CD, DVD or Blu-ray through Windows (IMAPI2), or saved as an ISO
 * image. Files, dialogs and drives are handled in main (`burnDataDiscIpc.ts`); this window holds tokens only. Files
 * are streamed from where they are (no copies); the disc is closed and never erased or appended to.
 */
interface Item { token: string; name: string; dir: boolean; bytes: number; files: number }
interface Drive { id: string; name: string; paths: string[]; data: boolean; media: 'blank' | 'not-blank' | 'none' | 'unknown'; freeBytes: number }
interface Plan { ok: boolean; problems: string[]; warnings: string[]; label?: string; totalBytes?: number; estimateBytes?: number; fits?: string; capacityBytes?: number; fileSystems?: string[]; files?: number; folders?: number }
type BurnState = { phase: 'idle' | 'preparing' | 'writing' | 'finishing' | 'done' | 'error'; percent?: number; message?: string }

const KIND_TEXT: Record<string, string> = { cd: 'CD (700 MB)', dvd: 'DVD (4.7 GB)', 'dvd-dl': 'DVD dual layer (8.5 GB)', bd: 'Blu-ray (25 GB)', 'bd-dl': 'Blu-ray dual layer (50 GB)' }
const MEDIA_TEXT: Record<Drive['media'], string> = { blank: 'blank disc', 'not-blank': 'disc not blank', none: 'no disc', unknown: 'disc unknown' }

/** The space the size bar measures against: the inserted blank disc's free space, else the smallest disc that fits. */
export function discSpace(plan: Plan | null, drive: Drive | undefined): { bytes: number; label: string } | null {
  if (!plan?.ok || !plan.estimateBytes) return null
  if (drive?.media === 'blank' && drive.freeBytes > 0) return { bytes: drive.freeBytes, label: `free on the disc in ${drive.paths[0] ?? drive.name}` }
  return plan.capacityBytes ? { bytes: plan.capacityBytes, label: `smallest disc: ${KIND_TEXT[plan.fits ?? ''] ?? plan.fits}` } : null
}

export function BurnDataDiscDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [items, setItems] = useState<Item[]>([])
  const [label, setLabel] = useState('')
  const [failed, setFailed] = useState<string[]>([])
  const [plan, setPlan] = useState<Plan | null>(null)
  const [drives, setDrives] = useState<Drive[] | null>(null)
  const [driveError, setDriveError] = useState<string | null>(null)
  const [driveId, setDriveId] = useState('')
  const [iso, setIso] = useState<{ tone: 'accent' | 'warn'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [burn, setBurn] = useState<BurnState>({ phase: 'idle' })
  const planSeq = useRef(0)
  const burning = burn.phase === 'preparing' || burn.phase === 'writing' || burn.phase === 'finishing'

  const refreshDrives = useCallback(async () => {
    setDriveError(null)
    const r = (await dataDisc.drives()) as { ok: boolean; drives?: Drive[]; error?: string }
    const list = r.ok ? (r.drives ?? []) : []
    setDrives(list)
    if (!r.ok) setDriveError(r.error ?? 'Windows did not list the disc writers.')
    setDriveId((cur) => (list.some((d) => d.id === cur) ? cur : (list.find((d) => d.data && d.media === 'blank')?.id ?? list.find((d) => d.data)?.id ?? '')))
  }, [])

  useEffect(() => { void refreshDrives() }, [refreshDrives])
  useEffect(() => dataDisc.onBurnEvent((raw) => {
    const e = raw as { phase: string; percent?: number }
    if (e.phase === 'progress') setBurn((b) => ({ ...b, percent: e.percent }))
    else if (e.phase === 'preparing' || e.phase === 'writing' || e.phase === 'finishing') setBurn((b) => ({ ...b, phase: e.phase as BurnState['phase'] }))
  }), [])

  // Re-plan in main (walk + checks + size estimate) shortly after the list or the label changes; stale replies are dropped.
  useEffect(() => {
    const seq = ++planSeq.current
    if (!items.length) { setPlan(null); return }
    const t = setTimeout(() => {
      void dataDisc.plan({ tokens: items.map((i) => i.token), label }).then((r) => { if (planSeq.current === seq) setPlan(r as Plan) })
    }, 250)
    return () => clearTimeout(t)
  }, [items, label])

  const add = async (kind: 'files' | 'folder'): Promise<void> => {
    const r = (await dataDisc.add(kind)) as { ok: boolean; cancelled?: boolean; items?: Item[]; failed?: string[]; error?: string }
    if (r.cancelled) return
    if (!r.ok) { setFailed(r.error ? [r.error] : []); return }
    setFailed(r.failed ?? [])
    setIso(null)
    setItems((cur) => [...cur, ...(r.items ?? [])])
  }
  const remove = (token: string): void => { setIso(null); setItems((cur) => cur.filter((i) => i.token !== token)) }

  const saveIso = async (): Promise<void> => {
    setSaving(true); setIso(null)
    try {
      const r = (await dataDisc.saveIso({ tokens: items.map((i) => i.token), label })) as { ok: boolean; cancelled?: boolean; name?: string; bytes?: number; error?: string }
      if (r.cancelled) return
      setIso(r.ok ? { tone: 'accent', text: `ISO image saved: ${r.name}${r.bytes ? ` (${formatBytes(r.bytes)})` : ''}` } : { tone: 'warn', text: r.error ?? 'The ISO image could not be saved.' })
    } finally { setSaving(false) }
  }
  const startBurn = async (): Promise<void> => {
    setBurn({ phase: 'preparing', percent: 0 })
    const r = (await dataDisc.burn({ tokens: items.map((i) => i.token), label, recorderId: driveId })) as { ok: boolean; error?: string; cancelled?: boolean }
    if (r.cancelled) setBurn({ phase: 'idle' })
    else setBurn(r.ok ? { phase: 'done', message: 'The disc is finished.' } : { phase: 'error', message: r.error ?? 'The disc could not be burned.' })
    void refreshDrives()
  }

  const drive = drives?.find((d) => d.id === driveId)
  const space = discSpace(plan, drive)
  const tooBig = !!(space && plan?.estimateBytes && plan.estimateBytes > space.bytes)
  const ready = !!plan?.ok && items.length > 0
  const canBurn = ready && !!drive && drive.data && drive.media === 'blank' && !tooBig && !burning && !saving
  const phaseText = burn.phase === 'preparing' ? 'Preparing the disc…' : burn.phase === 'writing' ? 'Writing the disc — keep the drive closed' : 'Finishing the disc…'
  const total = items.reduce((s, i) => s + i.bytes, 0)

  return (
    <Dialog title="Burn to disc" size="L" onClose={burning ? () => undefined : onClose} dismissible={!burning}
      actions={<>
        <Button kind="secondary" onClick={() => void saveIso()} disabled={!ready || burning || saving} loading={saving} data-testid="dd-save-iso">Save ISO…</Button>
        <Button kind="primary" onClick={() => void startBurn()} disabled={!canBurn} data-testid="dd-burn">Burn</Button>
        <Button kind="ghost" onClick={onClose} disabled={burning} data-testid="dd-close">Close</Button>
      </>}>
      <div style={{ display: 'flex', alignItems: 'end', gap: 8 }}>
        <TextField label="Disc label" value={label} maxLength={32} hint={plan?.ok && plan.label ? `Written as ${plan.label}` : 'Up to 16 letters, digits, spaces, _ or -'} onChange={setLabel} disabled={burning} data-testid="dd-label" />
        <span style={{ flex: 1 }} />
        <Button kind="secondary" onClick={() => void add('files')} disabled={burning} data-testid="dd-add-files">Add files…</Button>
        <Button kind="secondary" onClick={() => void add('folder')} disabled={burning} data-testid="dd-add-folder">Add folder…</Button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0 6px' }}>
        <strong>On the disc</strong>
        <Badge>{items.length} · {formatBytes(total)}</Badge>
      </div>
      {items.length === 0 && <p className="ui-hint" data-testid="dd-empty">Add files or folders. Each one goes to the top level of the disc under its own name.</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }} data-testid="dd-items">
        {items.map((it) => (
          <li key={it.token} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', gap: 8, alignItems: 'center' }} data-testid="dd-item">
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={it.name}>{it.dir ? <><Badge>Folder</Badge> </> : null}{it.name}</span>
            <span className="ui-hint">{it.dir ? `${it.files} file${it.files === 1 ? '' : 's'} · ` : ''}{formatBytes(it.bytes)}</span>
            <IconButton label={`Remove ${it.name}`} onClick={() => remove(it.token)} disabled={burning}>×</IconButton>
          </li>
        ))}
      </ul>

      {space && plan?.estimateBytes ? (
        <div style={{ marginTop: 12 }} data-testid="dd-size">
          <span className="ui-hint">{formatBytes(plan.estimateBytes)} of {formatBytes(space.bytes)} ({space.label}) · {(plan.fileSystems ?? []).join(' + ')}</span>
          <ProgressBar label="Disc space used" value={plan.estimateBytes / space.bytes} />
        </div>
      ) : null}
      {failed.length > 0 && <Notice tone="warn" testId="dd-failed"><ul style={{ margin: 0 }}>{failed.map((f, i) => <li key={i}>{f}</li>)}</ul></Notice>}
      {plan && (plan.problems.length > 0 || plan.warnings.length > 0 || tooBig) && (
        <Notice tone={plan.problems.length || tooBig ? 'warn' : 'neutral'} testId="dd-issues">
          <ul style={{ margin: 0 }}>
            {plan.problems.map((x, i) => <li key={`p${i}`}><Badge tone="error">Error</Badge> {x}</li>)}
            {tooBig && <li><Badge tone="error">Error</Badge> The files do not fit on the disc in the drive.</li>}
            {plan.warnings.map((x, i) => <li key={`w${i}`}><Badge tone="warn">Warning</Badge> {x}</li>)}
          </ul>
        </Notice>
      )}
      {iso && <Notice tone={iso.tone} testId="dd-iso-result">{iso.text}</Notice>}

      <div style={{ display: 'flex', alignItems: 'end', gap: 8, marginTop: 12 }}>
        <Select<string>
          label="Disc writer"
          value={driveId}
          testId="dd-drive"
          disabled={burning || !drives?.length}
          options={drives?.length ? drives.map((d) => ({ value: d.id, label: `${d.paths[0] ? `${d.paths[0]} ` : ''}${d.name} — ${d.data ? `${MEDIA_TEXT[d.media]}${d.media === 'blank' && d.freeBytes ? `, ${formatBytes(d.freeBytes)} free` : ''}` : 'cannot write data discs'}`, disabled: !d.data })) : [{ value: '', label: drives ? 'No disc writer found' : 'Looking for disc writers…' }]}
          onChange={setDriveId}
          {...(driveError ? { error: driveError } : {})}
        />
        <IconButton label="Look for disc writers again" onClick={() => void refreshDrives()} disabled={burning} data-testid="dd-drives-refresh">⟳</IconButton>
      </div>
      {burning && (
        <div style={{ marginTop: 8 }} data-testid="dd-progress">
          <span className="ui-hint">{phaseText}{burn.phase === 'writing' ? ` · ${burn.percent ?? 0} %` : ''}</span>
          <ProgressBar label={phaseText} value={burn.phase === 'writing' ? (burn.percent ?? 0) / 100 : undefined} />
          <Button kind="ghost" onClick={() => void dataDisc.cancel()} disabled={burn.phase !== 'preparing'} data-testid="dd-cancel">Cancel</Button>
        </div>
      )}
      {(burn.phase === 'done' || burn.phase === 'error') && <Notice tone={burn.phase === 'done' ? 'accent' : 'warn'} testId="dd-burn-result">{burn.message}</Notice>}
    </Dialog>
  )
}
