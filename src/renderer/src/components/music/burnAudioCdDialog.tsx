import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Dialog, IconButton, Notice, ProgressBar, Select, TextField } from '../../ui'
import { audioCd } from '../../store/audioCd'
import {
  CD_FRAME_SAMPLES,
  CD_MAX_PROGRAM_FRAMES,
  checkRedBook,
  formatMsf,
  layoutCdAlbum,
  type CdAlbum,
  type CdIssue,
  type CdSourceFormat
} from '../../../../shared/music/cdMaster'

/**
 * Audio CD dialog (R12b): sequence rendered 44.1 kHz/16-bit WAV files into an album, check it against the Red Book
 * live, write + verify the BIN/CUE/PQ/MD5 image, then burn it disc-at-once through Windows (IMAPI2). Files and drives
 * are handled in main (`burnAudioCdIpc.ts`); this window holds tokens only.
 */
interface Row extends CdSourceFormat { token: string; name: string; samples: number; title: string; gap: string; crossfade: string; isrc: string }
interface Drive { id: string; name: string; paths: string[]; rawCd: boolean; media: 'blank' | 'not-blank' | 'none' | 'unknown' }
type BurnState = { phase: 'idle' | 'preparing' | 'writing' | 'finishing' | 'done' | 'error'; percent?: number; message?: string }

const api = (): typeof audioCd => audioCd
const num = (s: string): number | undefined => {
  const v = Number(s.replace(',', '.'))
  return s.trim() && Number.isFinite(v) && v >= 0 ? v : undefined
}
const stripExt = (n: string): string => n.replace(/\.[^.]+$/, '')

/** The album as the main process validates it (lengths are re-read from the files there). */
export function albumOf(meta: { title: string; performer: string; upc: string }, rows: Row[]): CdAlbum {
  return {
    title: meta.title.trim(),
    ...(meta.performer.trim() ? { performer: meta.performer.trim() } : {}),
    ...(meta.upc.trim() ? { upc: meta.upc.trim() } : {}),
    tracks: rows.map((r, i) => {
      const xf = i > 0 ? num(r.crossfade) : undefined
      // A crossfade replaces the gap (its field is disabled), so the gap is not sent with it.
      const gap = xf ? undefined : num(r.gap)
      const isrc = r.isrc.replace(/-/g, '').trim().toUpperCase()
      return { title: r.title.trim(), lengthSamples: r.samples, ...(gap !== undefined ? { gapSeconds: gap } : {}), ...(xf ? { crossfadeSeconds: xf } : {}), ...(isrc ? { isrc } : {}) }
    })
  }
}

const MEDIA_TEXT: Record<Drive['media'], string> = { blank: 'blank disc', 'not-blank': 'disc not blank', none: 'no disc', unknown: 'disc unknown' }

export function BurnAudioCdDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [meta, setMeta] = useState({ title: '', performer: '', upc: '', baseName: 'Album' })
  const [rows, setRows] = useState<Row[]>([])
  const [failed, setFailed] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [image, setImage] = useState<{ token: string; label: string; warnings: string[] } | null>(null)
  const [writeError, setWriteError] = useState<string[]>([])
  const [drives, setDrives] = useState<Drive[] | null>(null)
  const [driveError, setDriveError] = useState<string | null>(null)
  const [driveId, setDriveId] = useState('')
  const [burn, setBurn] = useState<BurnState>({ phase: 'idle' })

  const album = useMemo(() => albumOf(meta, rows), [meta, rows])
  const issues: CdIssue[] = useMemo(() => (rows.length ? checkRedBook(album, rows) : []), [album, rows])
  const total = useMemo(() => {
    if (!rows.length) return 0
    try { return Math.floor(layoutCdAlbum(album).totalSamples / CD_FRAME_SAMPLES) } catch { return 0 }
  }, [album, rows.length])
  const errors = issues.filter((i) => i.level === 'error')
  const burning = burn.phase === 'preparing' || burn.phase === 'writing' || burn.phase === 'finishing'

  const refreshDrives = useCallback(async () => {
    setDriveError(null)
    const r = (await api().drives()) as { ok: boolean; drives?: Drive[]; error?: string }
    const list = r.ok ? (r.drives ?? []) : []
    setDrives(list)
    if (!r.ok) setDriveError(r.error ?? 'Windows did not list the CD writers.')
    setDriveId((cur) => (list.some((d) => d.id === cur) ? cur : (list.find((d) => d.rawCd)?.id ?? '')))
  }, [])

  useEffect(() => { void refreshDrives() }, [refreshDrives])
  useEffect(() => api().onBurnEvent((raw) => {
    const e = raw as { phase: string; percent?: number }
    if (e.phase === 'progress') setBurn((b) => ({ ...b, percent: e.percent }))
    else if (e.phase === 'preparing' || e.phase === 'writing' || e.phase === 'finishing') setBurn((b) => ({ ...b, phase: e.phase as BurnState['phase'] }))
  }), [])

  const addTracks = async (): Promise<void> => {
    const r = (await api().addTracks()) as { ok: boolean; tracks?: Omit<Row, 'title' | 'gap' | 'crossfade' | 'isrc'>[]; failed?: { name: string; error: string }[]; error?: string }
    if (!r.ok) { if (r.error) setFailed([r.error]); return }
    setFailed((r.failed ?? []).map((f) => `${f.name}: ${f.error}`))
    setImage(null)
    setRows((cur) => [...cur, ...(r.tracks ?? []).map((t) => ({ ...t, title: stripExt(t.name), gap: '2', crossfade: '', isrc: '' }))].slice(0, 99))
  }
  const edit = (i: number, patch: Partial<Row>): void => { setImage(null); setRows((cur) => cur.map((r, k) => (k === i ? { ...r, ...patch } : r))) }
  const move = (i: number, d: -1 | 1): void => {
    setImage(null)
    setRows((cur) => { const n = [...cur]; const j = i + d; if (j < 0 || j >= n.length) return cur; [n[i], n[j]] = [n[j]!, n[i]!]; return n })
  }
  const remove = (i: number): void => { setImage(null); setRows((cur) => cur.filter((_, k) => k !== i)) }

  const writeImage = async (): Promise<void> => {
    setBusy(true); setWriteError([])
    try {
      const r = (await api().writeImage({ album, tokens: rows.map((x) => x.token), baseName: meta.baseName.trim() || 'Album' })) as
        { ok: boolean; cancelled?: boolean; error?: string; issues?: CdIssue[]; problems?: string[]; imageToken?: string; files?: string[]; folder?: string }
      if (r.cancelled) return
      if (!r.ok || !r.imageToken) { setWriteError([...(r.error ? [r.error] : []), ...(r.issues ?? []).filter((x) => x.level === 'error').map((x) => x.message), ...(r.problems ?? [])]); return }
      setImage({ token: r.imageToken, label: `Image written and checked: ${(r.files ?? []).join(', ')}`, warnings: [] })
    } finally { setBusy(false) }
  }
  const openImage = async (): Promise<void> => {
    const r = (await api().openImage()) as { ok: boolean; cancelled?: boolean; imageToken?: string; name?: string; tracks?: number; seconds?: number; warnings?: string[]; problems?: string[]; error?: string }
    if (r.cancelled) return
    if (!r.ok || !r.imageToken) { setWriteError([...(r.error ? [r.error] : []), ...(r.problems ?? [])]); return }
    setWriteError([])
    setImage({ token: r.imageToken, label: `${r.name}: ${r.tracks} tracks, ${formatMsf(Math.round((r.seconds ?? 0) * 75))}`, warnings: r.warnings ?? [] })
  }
  const startBurn = async (): Promise<void> => {
    if (!image) return
    setBurn({ phase: 'preparing', percent: 0 })
    const r = (await api().burn({ imageToken: image.token, recorderId: driveId })) as { ok: boolean; error?: string; cancelled?: boolean; warnings?: string[] }
    if (r.cancelled) setBurn({ phase: 'idle' })
    else setBurn(r.ok ? { phase: 'done', message: 'The CD is finished.' } : { phase: 'error', message: r.error ?? 'The CD could not be burned.' })
    void refreshDrives()
  }

  const drive = drives?.find((d) => d.id === driveId)
  const canBurn = !!image && !!drive && drive.rawCd && drive.media === 'blank' && !burning
  const phaseText = burn.phase === 'preparing' ? 'Preparing the disc…' : burn.phase === 'writing' ? 'Writing the disc — keep the drive closed' : 'Finishing the disc…'

  return (
    <Dialog title="Audio CD" size="L" onClose={burning ? () => undefined : onClose} dismissible={!burning}
      actions={<>
        <Button kind="secondary" onClick={() => void openImage()} disabled={busy || burning} data-testid="cd-open-image">Open image…</Button>
        <Button kind="secondary" onClick={() => void writeImage()} disabled={busy || burning || rows.length === 0 || errors.length > 0} loading={busy} data-testid="cd-write-image">Write image…</Button>
        <Button kind="primary" onClick={() => void startBurn()} disabled={!canBurn} data-testid="cd-burn">Burn CD</Button>
        <Button kind="ghost" onClick={onClose} disabled={burning} data-testid="cd-close">Close</Button>
      </>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 1.2fr)', gap: 8 }}>
        <TextField label="Album title" value={meta.title} maxLength={160} onChange={(v) => setMeta({ ...meta, title: v })} data-testid="cd-album-title" />
        <TextField label="Performer" value={meta.performer} maxLength={160} onChange={(v) => setMeta({ ...meta, performer: v })} />
        <TextField label="UPC / EAN" value={meta.upc} maxLength={20} inputMode="numeric" onChange={(v) => setMeta({ ...meta, upc: v })} />
        <TextField label="File name" value={meta.baseName} maxLength={120} onChange={(v) => setMeta({ ...meta, baseName: v })} />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0 6px' }}>
        <strong>Tracks</strong>
        <Badge tone={total > CD_MAX_PROGRAM_FRAMES ? 'error' : 'neutral'}>{rows.length} · {formatMsf(total)}</Badge>
        <span style={{ flex: 1 }} />
        <Button kind="secondary" onClick={() => void addTracks()} disabled={burning || rows.length >= 99} data-testid="cd-add-tracks">Add tracks…</Button>
      </div>
      {rows.length === 0 && <p className="ui-hint" data-testid="cd-empty">Add 44.1 kHz, 16-bit stereo WAV files (Mix as audio file renders them).</p>}
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }} data-testid="cd-tracks">
        {rows.map((r, i) => (
          <li key={r.token} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.7fr) auto', gap: 8, alignItems: 'start' }} data-testid="cd-track">
            <span className="ui-hint" style={{ paddingTop: 30 }}>{i + 1}</span>
            <TextField label="Title" hint={`${r.name} · ${formatMsf(Math.floor(r.samples / CD_FRAME_SAMPLES))}`} value={r.title} maxLength={160} onChange={(v) => edit(i, { title: v })} />
            <TextField label={i === 0 ? 'Pregap (s)' : 'Gap (s)'} value={r.gap} inputMode="decimal" disabled={i > 0 && !!num(r.crossfade)} onChange={(v) => edit(i, { gap: v })} />
            <TextField label="Crossfade (s)" value={i === 0 ? '' : r.crossfade} inputMode="decimal" disabled={i === 0} onChange={(v) => edit(i, { crossfade: v })} />
            <TextField label="ISRC" value={r.isrc} maxLength={15} onChange={(v) => edit(i, { isrc: v })} />
            <span style={{ display: 'flex', paddingTop: 22 }}>
              <IconButton label="Move up" onClick={() => move(i, -1)} disabled={i === 0 || burning}>↑</IconButton>
              <IconButton label="Move down" onClick={() => move(i, 1)} disabled={i === rows.length - 1 || burning}>↓</IconButton>
              <IconButton label="Remove track" onClick={() => remove(i)} disabled={burning}>×</IconButton>
            </span>
          </li>
        ))}
      </ol>

      {failed.length > 0 && <Notice tone="warn" testId="cd-failed"><ul style={{ margin: 0 }}>{failed.map((f, i) => <li key={i}>{f}</li>)}</ul></Notice>}
      {issues.length > 0 && (
        <Notice tone={errors.length ? 'warn' : 'neutral'} testId="cd-issues">
          <ul style={{ margin: 0 }}>{issues.map((x, i) => <li key={i}><Badge tone={x.level === 'error' ? 'error' : 'warn'}>{x.level === 'error' ? 'Error' : 'Warning'}</Badge> {x.message}</li>)}</ul>
        </Notice>
      )}
      {writeError.length > 0 && <Notice tone="warn" testId="cd-write-error"><ul style={{ margin: 0 }}>{writeError.map((f, i) => <li key={i}>{f}</li>)}</ul></Notice>}
      {image && (
        <Notice tone="accent" testId="cd-image">
          {image.label}
          {image.warnings.length > 0 && <ul style={{ margin: 0 }}>{image.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>}
        </Notice>
      )}

      <div style={{ display: 'flex', alignItems: 'end', gap: 8, marginTop: 12 }}>
        <Select<string>
          label="CD writer"
          className="cd-drive"
          value={driveId}
          testId="cd-drive"
          disabled={burning || !drives?.length}
          options={drives?.length ? drives.map((d) => ({ value: d.id, label: `${d.paths[0] ? `${d.paths[0]} ` : ''}${d.name} — ${d.rawCd ? MEDIA_TEXT[d.media] : 'cannot write audio CDs'}`, disabled: !d.rawCd })) : [{ value: '', label: drives ? 'No CD writer found' : 'Looking for CD writers…' }]}
          onChange={setDriveId}
          {...(driveError ? { error: driveError } : {})}
        />
        <IconButton label="Look for CD writers again" onClick={() => void refreshDrives()} disabled={burning} data-testid="cd-drives-refresh">⟳</IconButton>
      </div>
      {burning && (
        <div style={{ marginTop: 8 }} data-testid="cd-progress">
          <span className="ui-hint">{phaseText}{burn.phase === 'writing' ? ` · ${burn.percent ?? 0} %` : ''}</span>
          <ProgressBar label={phaseText} value={burn.phase === 'writing' ? (burn.percent ?? 0) / 100 : undefined} />
          {burn.phase === 'preparing' && <Button kind="ghost" onClick={() => void api().cancel()}>Cancel</Button>}
        </div>
      )}
      {(burn.phase === 'done' || burn.phase === 'error') && <Notice tone={burn.phase === 'done' ? 'accent' : 'warn'} testId="cd-burn-result">{burn.message}</Notice>}
    </Dialog>
  )
}
