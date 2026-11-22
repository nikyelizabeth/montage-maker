import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge, Button, Checkbox, ErrorNotice, Section, Select, TextField } from '../../ui'
import { liveService } from '../../store/liveService'
import { defaultBroadcastProfile, validateIngestUrl, type BroadcastProfile } from '../../../../shared/live/broadcastProfile'
import { SETUP_APPLIED_EVENT, SETUP_STORAGE } from '../../../../shared/live/setupRecommend'

/**
 * Go Live panel (BC-stream-core, dark behind `liveStudio` like the rest of Live). The person types the server address and the
 * stream key; nothing connects until they press Go Live. The key is write-only here (main seals it with the OS). LIVE and Stop
 * stay visible for as long as a broadcast runs. The local recording is independent: Stop here never stops it.
 */
type SinkState = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'failed' | 'stopped'
interface Status {
  state: SinkState; attempt: number; backup: boolean; framesSent: number; framesDropped: number
  framesSkipped?: number; bytesSent?: number; encoderPending?: number; targetKbps?: number | null; lastError: string | null
}
const PROFILE_ID = 'main'
const URL_KEY = 'mm.live.broadcast.serverUrl'
const BACKUP_KEY = 'mm.live.broadcast.backupUrl'
/** Live mark chord (does not steal timeline M). Shown on the Marker control. */
export const LIVE_MARKER_SHORTCUT = 'Ctrl+Shift+M'
const idle: Status = { state: 'idle', attempt: 0, backup: false, framesSent: 0, framesDropped: 0, framesSkipped: 0, bytesSent: 0, encoderPending: 0, targetKbps: null, lastError: null }
const asStatus = (v: unknown): Status | null => {
  const s = v && typeof v === 'object' ? (v as { status?: unknown }).status : null
  return s && typeof s === 'object' && typeof (s as Status).state === 'string' ? (s as Status) : null
}
const RES: { label: string; w: number; h: number }[] = [
  { label: '1280 x 720', w: 1280, h: 720 },
  { label: '854 x 480', w: 854, h: 480 },
  { label: '1920 x 1080', w: 1920, h: 1080 }
]

/** Read Size + server chrome from the same keys the setup wizard Apply writes. Exported for unit tests. */
export function readBroadcastChromeFromStorage(
  getItem: (key: string) => string | null = (k) => { try { return window.localStorage.getItem(k) } catch { return null } }
): { serverUrl: string; resIdx: number } {
  const serverUrl = getItem(URL_KEY) ?? ''
  const w = Number(getItem(SETUP_STORAGE.width))
  const h = Number(getItem(SETUP_STORAGE.height))
  const i = RES.findIndex((r) => r.w === w && r.h === h)
  return { serverUrl, resIdx: i >= 0 ? i : 0 }
}

export function BroadcastPanel({ getCanvas }: { getCanvas: () => HTMLCanvasElement | null }): React.JSX.Element {
  const initial = readBroadcastChromeFromStorage()
  const [serverUrl, setServerUrl] = useState(initial.serverUrl)
  const [backupUrl, setBackupUrl] = useState(() => { try { return window.localStorage.getItem(BACKUP_KEY) ?? '' } catch { return '' } })
  const [keyDraft, setKeyDraft] = useState('')
  const [hasKey, setHasKey] = useState(false)
  const [status, setStatus] = useState<Status>(idle)
  const [error, setError] = useState<string | null>(null)
  const [markNotice, setMarkNotice] = useState<string | null>(null)
  const [platformMark, setPlatformMark] = useState(false)
  const [privateNotice, setPrivateNotice] = useState<string | null>(null)
  const [resIdx, setResIdx] = useState(initial.resIdx)
  const pump = useRef<ReturnType<typeof setInterval> | null>(null)
  const busy = useRef(false)
  const off = useRef<HTMLCanvasElement | null>(null)
  const active = status.state === 'connecting' || status.state === 'live' || status.state === 'reconnecting'

  const profile = (): BroadcastProfile => {
    const base = defaultBroadcastProfile(PROFILE_ID, 'Live')
    let fps = base.fps
    let videoKbps = base.videoKbps
    let preset = base.preset
    try {
      const f = Number(window.localStorage.getItem(SETUP_STORAGE.fps))
      const k = Number(window.localStorage.getItem(SETUP_STORAGE.videoKbps))
      const p = window.localStorage.getItem(SETUP_STORAGE.preset)
      if (f >= 5 && f <= 60) fps = f
      if (k >= 200 && k <= 30_000) videoKbps = k
      if (p === 'ultrafast' || p === 'superfast' || p === 'veryfast' || p === 'faster' || p === 'fast') preset = p
    } catch { /* private storage */ }
    return {
      ...base, serverUrl: serverUrl.trim(), width: RES[resIdx]!.w, height: RES[resIdx]!.h, fps, videoKbps, preset,
      ...(backupUrl.trim() ? { backupUrl: backupUrl.trim() } : {})
    }
  }
  const urlProblem = serverUrl.trim() ? validateIngestUrl(serverUrl.trim()) : null
  const backupProblem = backupUrl.trim() ? validateIngestUrl(backupUrl.trim()) : null

  useEffect(() => { void liveService.broadcastKeyHas(PROFILE_ID).then((r) => setHasKey((r as { has?: boolean })?.has === true)).catch(() => undefined) }, [])
  useEffect(() => { try { window.localStorage.setItem(URL_KEY, serverUrl) } catch { /* private storage */ } }, [serverUrl])
  useEffect(() => { try { window.localStorage.setItem(BACKUP_KEY, backupUrl) } catch { /* private storage */ } }, [backupUrl])

  // Wizard Apply writes storage then fires SETUP_APPLIED_EVENT; re-read so Size/server match what Go Live will use.
  useEffect(() => {
    if (active) return
    const sync = (): void => {
      const next = readBroadcastChromeFromStorage()
      setServerUrl(next.serverUrl)
      setResIdx(next.resIdx)
    }
    window.addEventListener(SETUP_APPLIED_EVENT, sync)
    return () => window.removeEventListener(SETUP_APPLIED_EVENT, sync)
  }, [active])

  const stopPump = useCallback(() => { if (pump.current) clearInterval(pump.current); pump.current = null }, [])
  useEffect(() => stopPump, [stopPump])
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => { void liveService.goLiveStatus().then((r) => { const s = asStatus(r); if (s) setStatus(s) }).catch(() => undefined) }, 1000)
    return () => clearInterval(t)
  }, [active])

  const startPump = (p: BroadcastProfile): void => {
    stopPump()
    pump.current = setInterval(() => {
      const src = getCanvas()
      if (!src || busy.current) return
      const c = off.current ?? (off.current = document.createElement('canvas'))
      c.width = p.width; c.height = p.height
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.drawImage(src, 0, 0, p.width, p.height)
      const d = ctx.getImageData(0, 0, p.width, p.height)
      busy.current = true
      void liveService.goLiveFrame(new Uint8Array(d.data.buffer, d.data.byteOffset, d.data.byteLength)).catch(() => undefined).finally(() => { busy.current = false })
    }, Math.round(1000 / p.fps))
  }

  const saveKey = async (): Promise<void> => {
    setError(null)
    const r = (await liveService.broadcastKeySet(PROFILE_ID, keyDraft, true)) as { ok: boolean; error?: string }
    if (r.ok) { setHasKey(true); setKeyDraft('') } else setError(r.error ?? 'The stream key could not be saved.')
  }
  const removeKey = async (): Promise<void> => {
    await liveService.broadcastKeyRemove(PROFILE_ID, true)
    setHasKey(false)
  }
  const goLive = async (): Promise<void> => {
    setError(null)
    const p = profile()
    const r = (await liveService.goLive(p, true)) as { ok: boolean; error?: string }
    const s = asStatus(r)
    if (s) setStatus(s)
    if (!r.ok) { setError(r.error ?? 'Could not go live.'); return }
    startPump(p)
  }
  const stop = async (): Promise<void> => {
    stopPump()
    const s = asStatus(await liveService.goLiveStop())
    setStatus(s ?? { ...idle, state: 'stopped' })
  }
  const addMarker = useCallback(async (): Promise<void> => {
    setMarkNotice(null)
    setError(null)
    const r = (await liveService.marker({ name: undefined, platformMark, profileId: PROFILE_ID }, true)) as {
      ok: boolean; error?: string; notice?: string | null; marker?: { name: string }; platform?: { ok: boolean; error?: string; notice?: string }
    }
    if (!r.ok) { setError(r.error ?? 'Could not add a marker.'); return }
    const plat = r.platform && !r.platform.ok ? r.platform.error : r.platform?.notice
    setMarkNotice([r.notice, r.marker ? `Added ${r.marker.name}` : null, plat].filter(Boolean).join(' · ') || 'Marker added.')
  }, [platformMark])

  // Live-local mark chord (Ctrl+Shift+M). Does not register in exposed-commands; does not steal timeline M.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey) return
      if (e.key !== 'M' && e.key !== 'm') return
      const t = e.target as HTMLElement | null
      const tag = t?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || t?.isContentEditable) return
      e.preventDefault()
      void addMarker()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [addMarker])

  const privateTest = async (): Promise<void> => {
    setPrivateNotice(null)
    setError(null)
    const r = (await liveService.privateTest({ kind: 'custom-rtmp' }, true)) as { ok: boolean; error?: string; mode?: string; label?: string }
    if (!r.ok) { setPrivateNotice(r.error ?? 'Private test is not available.'); return }
    setPrivateNotice(r.label ?? `Private test mode: ${r.mode}`)
  }

  // Scheduled Go Live: this panel is the acknowledged editor (shows LIVE + Stop). Main fires only after the ack.
  useEffect(() => {
    const off = liveService.onScheduleFire((raw) => {
      const n = raw as { ok?: boolean; kind?: string; notice?: string | null; profile?: BroadcastProfile | null }
      if (n.kind === 'stream' && n.ok && n.profile) {
        setError(null)
        void liveService.goLiveStatus().then((r) => { const s = asStatus(r); if (s) setStatus(s) }).catch(() => undefined)
        startPump(n.profile)
      } else if (n.notice) setError(n.notice)
    })
    void liveService.scheduleAck().catch(() => undefined)
    return off
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Stop feeding frames as soon as the broadcast has ended on its own (retries used up).
  useEffect(() => { if (status.state === 'failed' || status.state === 'stopped') stopPump() }, [status.state, stopPump])

  const badge = status.state === 'live'
    ? <Badge tone="error">● LIVE</Badge>
    : status.state === 'connecting'
      ? <Badge tone="warn">Connecting…</Badge>
      : status.state === 'reconnecting'
        ? <Badge tone="warn">{`Reconnecting (try ${status.attempt + 1})…`}</Badge>
        : status.state === 'failed'
          ? <Badge tone="error">Not connected</Badge>
          : <Badge tone="neutral">Off air</Badge>

  return (
    <Section title="Go Live">
      <div data-testid="live-broadcast-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span data-testid="live-onair">{badge}</span>
          {active ? <Button kind="primary" data-testid="live-go-stop" onClick={() => void stop()}>Stop broadcast</Button> : (
            <Button kind="primary" data-testid="live-go-live" disabled={!serverUrl.trim() || !!urlProblem || !!backupProblem || !hasKey} onClick={() => void goLive()}>Go Live</Button>
          )}
          {status.state === 'live' ? <span className="ui-hint">{`${status.framesSent} frames sent, ${status.framesDropped} dropped${status.backup ? ' (backup server)' : ''}`}</span> : null}
        </div>
        <TextField label="Server address" value={serverUrl} onChange={setServerUrl} disabled={active} placeholder="rtmps://your-server.example/live" spellCheck={false} autoComplete="off" error={urlProblem ?? undefined} data-testid="live-broadcast-url" />
        <TextField label="Backup server address (optional)" value={backupUrl} onChange={setBackupUrl} disabled={active} placeholder="rtmps://backup.example/live" spellCheck={false} autoComplete="off" error={backupProblem ?? undefined} data-testid="live-broadcast-backup-url" />
        <div className="row" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <TextField label={hasKey ? 'Stream key (saved — type to replace)' : 'Stream key'} type="password" value={keyDraft} onChange={setKeyDraft} disabled={active} spellCheck={false} autoComplete="off" data-testid="live-broadcast-key" />
          <Button data-testid="live-broadcast-key-save" disabled={active || !keyDraft} onClick={() => void saveKey()}>Save key</Button>
          {hasKey ? <Button data-testid="live-broadcast-key-remove" disabled={active} onClick={() => void removeKey()}>Remove key</Button> : null}
        </div>
        <Select label="Size" value={String(resIdx)} disabled={active} testId="live-broadcast-res" onChange={(v) => setResIdx(Number(v))} options={RES.map((r, i) => ({ value: String(i), label: r.label }))} />
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button data-testid="live-marker" title={`Marker (${LIVE_MARKER_SHORTCUT})`} onClick={() => void addMarker()}>Marker</Button>
          <Checkbox label="Also try platform mark (opt-in)" checked={platformMark} onChange={setPlatformMark} testId="live-marker-platform" />
          <Button data-testid="live-private-test" onClick={() => void privateTest()}>Private test…</Button>
        </div>
        {markNotice ? <span className="ui-hint" data-testid="live-marker-notice">{markNotice}</span> : null}
        {privateNotice ? <span className="ui-hint" data-testid="live-private-test-notice">{privateNotice}</span> : null}
        {status.lastError && !active ? <ErrorNotice>{status.lastError}</ErrorNotice> : null}
        {status.state === 'reconnecting' ? <span className="ui-hint" data-testid="live-reconnect-note">{`${status.backup ? 'Trying the backup server. ' : ''}${status.lastError ?? ''}`.trim() || 'Reconnecting…'}</span> : null}
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
      </div>
    </Section>
  )
}
