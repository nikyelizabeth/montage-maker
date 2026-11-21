/**
 * Capture IPC surface (CAP-record-ui cp1). Electron-free: returns a channel -> handler map that `index.ts` registers through its
 * guarded `handle` (locked app / decoy rules apply there). Dark behind `enabled()`; every channel refuses while the flag is off.
 *
 * The renderer never names a path or a source it was not granted: `capture:start` needs a user-initiated call and a source the main
 * process brokered (`brokerSource`, the Chromium display-media grant). Chunks arrive on `capture:chunk` as bytes only.
 */
import { CaptureController } from './captureController'
import type { CaptureScan } from './captureStore'
import type { CaptureSource } from '../shared/capture'
import { openCaptureAudio, type AudioManifest, type OpenLane } from '../shared/captureAudioTracks'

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
}

/** What the Library shows for a finished capture: labels and counts only, never bytes or paths. */
export interface LibraryCapture { id: string; label: string; createdAt: number; chunks: number; protected: boolean; locked: boolean; problems: string[] }

export const MAX_CHUNK_BYTES = 8 * 1024 * 1024

type Fn = (e: unknown, ...args: unknown[]) => unknown

export const CAPTURE_CHANNELS = ['capture:state', 'capture:start', 'capture:chunk', 'capture:pause', 'capture:resume', 'capture:stop', 'capture:recoverable', 'capture:library', 'capture:discard', 'capture:marker', 'capture:replay-config', 'capture:replay-preview', 'capture:replay-save', 'capture:audio-open'] as const

export function createCaptureHandlers(d: CaptureIpcDeps): Record<(typeof CAPTURE_CHANNELS)[number], Fn> {
  function gate<T>(fn: () => Promise<T> | T): () => Promise<T> {
    return async () => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      return fn()
    }
  }
  let source: CaptureSource | null = null
  const view = () => ({ session: d.controller.state, indicator: d.controller.indicator, captureId: d.controller.captureId })
  return {
    'capture:state': gate(() => view()),
    'capture:start': async (_e, userInitiated: unknown) => {
      if (!d.enabled()) throw new Error('Recording is not available.')
      if (userInitiated !== true) return view()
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
      await d.controller.push(u8)
      return { state: d.controller.state.state }
    },
    'capture:pause': gate(async () => { await d.controller.pause(); return view() }),
    'capture:resume': gate(async () => {
      if (source) await d.controller.resume(source)
      return view()
    }),
    'capture:stop': gate(async () => {
      const journal = await d.controller.stop()
      source = null
      return { ...view(), journal }
    }),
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
