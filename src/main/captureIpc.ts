/**
 * Capture IPC surface (CAP-record-ui cp1 + CAP-schedule). Electron-free: returns a channel -> handler map that `index.ts`
 * registers through its guarded `handle` (locked app / decoy rules apply there). Dark behind `enabled()`; every channel
 * refuses while the flag is off.
 *
 * The renderer never names a path or a source it was not granted: `capture:start` needs a user-initiated call and a source the main
 * process brokered (`brokerSource`, the Chromium display-media grant). Chunks arrive on `capture:chunk` as bytes only.
 * Scheduled arming (`capture:arm`) is also user-initiated; when the timer fires, start goes through the same broker +
 * `controller.start(..., true)` path — never a silent background capture.
 */
import { CaptureController } from './captureController'
import { CaptureScheduleHost, type CaptureScheduleHostDeps } from './captureScheduleHost'
import type { CaptureScan } from './captureStore'
import type { CaptureSource } from '../shared/capture'
import { openCaptureAudio, type AudioManifest, type OpenLane } from '../shared/captureAudioTracks'
import type { CaptureArmRequest, CaptureScheduleMode } from '../shared/captureSchedule'

export interface CaptureIpcDeps {
  controller: CaptureController
  enabled: () => boolean
  /** Resolves the source the person picked in the OS/Chromium picker; null when cancelled. Real broker lives in index.ts. */
  brokerSource: () => Promise<CaptureSource | null>
  /** Interrupted captures found on disk (journal state recording/paused). */
  scan: () => Promise<CaptureScan[]>
  /** Removes one capture; only called for an explicit user request on a non-active capture. */
  discard: (id: string) => Promise<void>
  /** Sealed audio-track manifest of one capture (null when it has none or it fails its checks). */
  loadAudioManifest: (id: string) => Promise<AudioManifest | null>
  /** Injected schedule host (tests). When omitted, a real-timer host is created that fires into broker + start. */
  scheduleHost?: CaptureScheduleHost
  /** Notifies the renderer that a scheduled fire started (or attempted) so MediaRecorder can attach. */
  notifyScheduleFire?: (payload: { ok: boolean; mode: CaptureScheduleMode; fireIndex: number; notice: string | null }) => void
  /** webContents id of the live editor window, or null when there is none (Player-only, closed, destroyed). Missing = none (fails closed). */
  editorSenderId?: () => number | null
  /** Timer overrides for the built-in schedule host (tests). */
  scheduleTimers?: Pick<CaptureScheduleHostDeps, 'now' | 'setTimer' | 'clearTimer'>
  /** First-chunk watchdog (tests inject a fake). Default setTimeout/clearTimeout. */
  watchdog?: { set: (fn: () => void, ms: number) => unknown; clear: (h: unknown) => void }
  /** How long a scheduled start may run without a chunk before main stops it. Default 15 s. */
  firstChunkTimeoutMs?: number
}

export const SCHEDULE_NEEDS_EDITOR_NOTICE = 'Scheduled capture skipped: open the editor to record.'
export const SCHEDULE_NO_DATA_NOTICE = 'Scheduled recording stopped: no recording data arrived.'
export const DEFAULT_FIRST_CHUNK_TIMEOUT_MS = 15_000

/** What the Library shows for a finished capture: labels and counts only, never bytes or paths. */
export interface LibraryCapture { id: string; label: string; createdAt: number; chunks: number; protected: boolean; locked: boolean; problems: string[] }

export const MAX_CHUNK_BYTES = 8 * 1024 * 1024

type Fn = (e: unknown, ...args: unknown[]) => unknown

export const CAPTURE_CHANNELS = [
  'capture:state',
  'capture:start',
  'capture:chunk',
  'capture:pause',
  'capture:resume',
  'capture:stop',
  'capture:recoverable',
  'capture:library',
  'capture:discard',
  'capture:marker',
  'capture:replay-config',
  'capture:replay-preview',
  'capture:replay-save',
  'capture:audio-open',
  'capture:arm',
  'capture:arm-cancel',
  'capture:schedule-ack',
  'capture:schedule-unack'
] as const

function parseArmBody(body: unknown): CaptureArmRequest | { error: string } {
  const o = body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  if (!o) return { error: 'Choose a delay or an interval.' }
  const mode = o['mode']
  if (mode !== 'delay' && mode !== 'interval') return { error: 'Choose a delay or an interval.' }
  const everyMs = o['everyMs']
  if (typeof everyMs !== 'number' || !Number.isFinite(everyMs)) return { error: 'Choose how long to wait.' }
  const maxFires = o['maxFires']
  return {
    mode,
    everyMs,
    userInitiated: true,
    maxFires: typeof maxFires === 'number' ? maxFires : undefined
  }
}

export function createCaptureHandlers(d: CaptureIpcDeps): Record<(typeof CAPTURE_CHANNELS)[number], Fn> {
  function gate<T>(fn: () => Promise<T> | T): () => Promise<T> {
    return async () => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      return fn()
    }
  }
  let source: CaptureSource | null = null
  // Editor renderer that confirmed it listens for schedule fires and shows the recording indicator + Stop.
  let ackedSender: number | null = null
  const editorAcked = (): boolean => {
    const id = d.editorSenderId?.() ?? null
    return id !== null && ackedSender === id
  }
  const wd = d.watchdog ?? { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) }
  let watch: unknown = null
  const clearWatch = (): void => {
    if (watch !== null) wd.clear(watch)
    watch = null
  }
  const schedule =
    d.scheduleHost ??
    new CaptureScheduleHost({
      ...d.scheduleTimers,
      onFire: async (ev) => {
        if (ev.userInitiated !== true) return
        // Privacy guard: never record unless an acknowledged editor can show the indicator and Stop.
        if (!editorAcked()) {
          d.notifyScheduleFire?.({ ok: false, mode: ev.mode, fireIndex: ev.fireIndex, notice: SCHEDULE_NEEDS_EDITOR_NOTICE })
          return
        }
        if (d.controller.state.state === 'recording' || d.controller.state.state === 'paused') {
          d.notifyScheduleFire?.({ ok: false, mode: ev.mode, fireIndex: ev.fireIndex, notice: 'A recording is already running.' })
          return
        }
        const picked = await d.brokerSource()
        if (!picked) {
          d.notifyScheduleFire?.({ ok: false, mode: ev.mode, fireIndex: ev.fireIndex, notice: 'Recording cancelled.' })
          return
        }
        source = picked
        const started = await d.controller.start(picked, true)
        const ok = started.state === 'recording'
        if (ok) {
          // No chunk soon after start means the renderer never attached: stop and clear instead of recording invisibly.
          clearWatch()
          watch = wd.set(() => {
            watch = null
            void (async () => {
              try { await d.controller.stop() } catch { /* already stopped */ }
              source = null
              d.notifyScheduleFire?.({ ok: false, mode: ev.mode, fireIndex: ev.fireIndex, notice: SCHEDULE_NO_DATA_NOTICE })
            })()
          }, d.firstChunkTimeoutMs ?? DEFAULT_FIRST_CHUNK_TIMEOUT_MS)
        }
        d.notifyScheduleFire?.({
          ok,
          mode: ev.mode,
          fireIndex: ev.fireIndex,
          notice: ok ? null : started.notice
        })
      }
    })
  const view = () => ({
    session: d.controller.state,
    indicator: d.controller.indicator,
    captureId: d.controller.captureId,
    schedule: schedule.status
  })
  return {
    'capture:state': gate(() => view()),
    'capture:start': async (_e, userInitiated: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (userInitiated !== true) return view()
      schedule.cancel()
      const picked = await d.brokerSource()
      if (!picked) return view()
      source = picked
      await d.controller.start(picked, true)
      return view()
    },
    'capture:chunk': async (_e, bytes: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      const u8 = bytes instanceof Uint8Array ? bytes : bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : null
      if (!u8 || u8.byteLength === 0 || u8.byteLength > MAX_CHUNK_BYTES) throw new Error('Invalid recording data.')
      clearWatch()
      await d.controller.push(u8)
      return { state: d.controller.state.state }
    },
    'capture:pause': gate(async () => { await d.controller.pause(); return view() }),
    'capture:resume': gate(async () => {
      if (source) await d.controller.resume(source)
      return view()
    }),
    'capture:schedule-ack': async (e) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      const id = (e as { sender?: { id?: unknown } } | null)?.sender?.id
      ackedSender = typeof id === 'number' ? id : null
      return { acked: editorAcked() }
    },
    'capture:schedule-unack': async (e) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      const id = (e as { sender?: { id?: unknown } } | null)?.sender?.id
      if (id === ackedSender) ackedSender = null
      return { acked: false }
    },
    'capture:stop': gate(async () => {
      clearWatch()
      const journal = await d.controller.stop()
      source = null
      return { ...view(), journal }
    }),
    // CAP-schedule: explicit arm only. Timer fire uses broker + controller.start(..., true); cancel leaves no capture.
    'capture:arm': async (_e, body: unknown, userInitiated: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (userInitiated !== true) return view()
      if (d.controller.state.state === 'recording' || d.controller.state.state === 'paused') {
        return { ...view(), schedule: { ...schedule.status, notice: 'Stop the recording before arming a timer.' } }
      }
      const parsed = parseArmBody(body)
      if ('error' in parsed) return { ...view(), schedule: { ...schedule.status, notice: parsed.error } }
      schedule.arm(parsed)
      return view()
    },
    'capture:arm-cancel': async (_e, userInitiated: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (userInitiated !== true) return view()
      schedule.cancel()
      return view()
    },
    'capture:recoverable': gate(async () => (await d.scan()).filter((s) => s.journal && s.journal.state !== 'stopped').map((s) => ({ id: s.id, journal: s.journal, problems: s.problems, locked: s.locked }))),
    'capture:library': gate(async (): Promise<LibraryCapture[]> =>
      (await d.scan())
        .filter((s) => s.journal?.state === 'stopped')
        .map((s) => ({
          id: s.id, label: s.journal!.sourceLabel, createdAt: s.journal!.createdAt, chunks: s.journal!.chunks ?? 0,
          protected: s.journal!.protected, locked: s.locked, problems: s.problems
        }))
        .sort((a, b) => b.createdAt - a.createdAt)),
    // Marker hotkey/button: name and colour are cleaned by the shared marker helpers; the time is the main process's recorded clock.
    'capture:marker': async (_e, opts: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      const o = (opts && typeof opts === 'object' ? opts : {}) as { name?: unknown; color?: unknown }
      return d.controller.addMarker({ name: typeof o.name === 'string' ? o.name : undefined, color: typeof o.color === 'string' ? o.color : undefined })
    },
    'capture:replay-config': async (_e, seconds: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      return d.controller.setReplay(seconds === null ? null : typeof seconds === 'number' ? seconds : null)
    },
    'capture:replay-preview': gate(async () => ({ status: d.controller.replayStatus, preview: await d.controller.previewReplay() })),
    // Save is always a deliberate click (userInitiated) and never stops the recording.
    'capture:replay-save': async (_e, userInitiated: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (userInitiated !== true) throw new Error('Invalid request.')
      const journal = await d.controller.saveReplay()
      return { journal, status: d.controller.replayStatus }
    },
    // Lanes for Video/Music Studio (CAP-audio-tracks-open): ids and offsets only, never paths. Music needs the project tempo.
    'capture:audio-open': async (_e, id: unknown, studio: unknown, bpm: unknown): Promise<OpenLane[]> => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id) || (studio !== 'video' && studio !== 'music')) throw new Error('Invalid request.')
      const manifest = await d.loadAudioManifest(id)
      if (!manifest) throw new Error('This recording has no separate audio tracks.')
      return openCaptureAudio(manifest, studio, { bpm: typeof bpm === 'number' ? bpm : undefined })
    },
    'capture:discard': async (_e, id: unknown, userInitiated: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (userInitiated !== true || typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) throw new Error('Invalid request.')
      if (d.controller.captureId === id) throw new Error('Stop the recording before discarding it.')
      await d.discard(id)
      return { ok: true }
    }
  }
}
