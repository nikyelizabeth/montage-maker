/**
 * Live instant replay adapter (LP-replay; dark behind `liveStudio`). Pure and Electron-free.
 *
 * Live does NOT own a buffer. The one encrypted CaptureRing lives in the main-process CaptureController (CAP-markers-replay);
 * Live drives it through the same `capture:replay-*` commands and only shapes the answers for the Live panel. Limits are the
 * shared CAP limits (`shared/captureReplay`), never a second copy. Nothing here holds footage: only counters and a notice.
 */
import { REPLAY_DEFAULT_SECONDS, REPLAY_MAX_SECONDS, REPLAY_MIN_SECONDS, clampReplaySeconds, replayOff, type ReplayStatus } from '../captureReplay'

export const LIVE_REPLAY_PRESETS_SEC = [15, 30, 60, 120] as const

export interface LiveReplayPreview { seconds: number; chunks: number; bytes: number }

export interface LiveReplayState {
  status: ReplayStatus
  /** What Save last would keep right now; cleared when Live stops. */
  preview: LiveReplayPreview | null
  /** Id of the recording the last save made (an id, never a path). */
  savedId: string | null
  notice: string | null
}

export const liveReplayIdle = (): LiveReplayState => ({ status: replayOff(), preview: null, savedId: null, notice: null })

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback)

/** Defensive parse of an IPC answer: unknown shapes become the "off" status instead of throwing. */
export function parseReplayStatus(raw: unknown): ReplayStatus {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const off = replayOff()
  return {
    enabled: o.enabled === true,
    keepSeconds: clampReplaySeconds(o.keepSeconds),
    heldSeconds: num(o.heldSeconds, 0),
    heldBytes: num(o.heldBytes, 0),
    maxBytes: num(o.maxBytes, off.maxBytes),
    truncated: o.truncated === true,
    notice: typeof o.notice === 'string' ? o.notice.slice(0, 300) : null
  }
}

export function parseReplayPreview(raw: unknown): LiveReplayPreview | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o.seconds !== 'number' || !Number.isFinite(o.seconds)) return null
  return { seconds: num(o.seconds, 0), chunks: Math.floor(num(o.chunks, 0)), bytes: num(o.bytes, 0) }
}

export type LiveReplayBlock = 'off' | 'locked' | 'not-recording' | 'empty'

/** Why Save last / Preview cannot run right now (null = allowed). The panel disables the buttons with this. */
export function liveReplayBlock(s: { status: ReplayStatus; recording: boolean; curtainActive: boolean }): LiveReplayBlock | null {
  if (s.curtainActive) return 'locked'
  if (!s.status.enabled) return 'off'
  if (!s.recording) return 'not-recording'
  if (s.status.heldSeconds <= 0) return 'empty'
  return null
}

export const LIVE_REPLAY_BLOCK_TEXT: Record<LiveReplayBlock, string> = {
  off: 'Turn on Save last to keep the latest seconds.',
  locked: 'Unlock to use replay.',
  'not-recording': 'Press Record to start filling the buffer.',
  empty: 'The buffer is still empty.'
}

export function applyReplayStatus(st: LiveReplayState, status: ReplayStatus): LiveReplayState {
  return { ...st, status, preview: status.enabled ? st.preview : null, notice: status.notice ?? st.notice }
}

/** Live Stop (or turning replay off): the preview and the saved-id hint are dropped; the buffer itself is the controller's. */
export function clearReplayOnStop(st: LiveReplayState): LiveReplayState {
  return { ...st, status: { ...replayOff(), keepSeconds: st.status.keepSeconds }, preview: null, savedId: null, notice: null }
}

/** Shapes a `capture:replay-save` answer. A null journal means nothing was saved (no ring yet): say so, change nothing else. */
export function applyReplaySave(st: LiveReplayState, raw: unknown): LiveReplayState {
  const o = (raw && typeof raw === 'object' ? raw : {}) as { journal?: { id?: unknown } | null; status?: unknown }
  const next = applyReplayStatus(st, parseReplayStatus(o.status ?? st.status))
  const id = o.journal && typeof o.journal.id === 'string' ? o.journal.id : null
  return id
    ? { ...next, savedId: id, notice: 'Saved as a new recording. The live recording keeps going.' }
    : { ...next, savedId: null, notice: 'Nothing was saved: the buffer is empty.' }
}

export function formatLiveReplayBudget(st: ReplayStatus): string {
  if (!st.enabled) return 'Replay: off'
  const keep = Math.max(REPLAY_MIN_SECONDS, Math.min(REPLAY_MAX_SECONDS, Math.round(st.keepSeconds || REPLAY_DEFAULT_SECONDS)))
  const mb = (b: number): string => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`)
  const base = `Holding ${Math.max(0, Math.round(st.heldSeconds))}s of ${keep}s · ${mb(st.heldBytes)} of ${mb(st.maxBytes)}`
  return st.truncated ? `${base} (disk limit)` : base
}
