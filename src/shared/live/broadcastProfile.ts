/**
 * Broadcast profile model + pure helpers (BC-stream-core, LS-2). Dark behind `liveStudio`. No I/O, no Electron.
 *
 * - The destination is ALWAYS typed by the user (rtmp:// or rtmps:// server address). There are no default endpoints.
 *   `BROADCAST_PRESET_TEMPLATES` only pre-fill a text box the person must still confirm; they never carry a key.
 * - The stream key is a separate secret: it never lives in a profile, a project, a log line or argv. The profile only
 *   says WHICH credential (`credentialId`) the main process should unseal at Go Live.
 * - Network traffic happens only after an explicit Go Live (enforced in main: `liveNetworkSink`).
 */
import { redactText } from '../logRedact'

export const BROADCAST_MAX_URL = 300
export const BROADCAST_MAX_KEY = 256
export const BROADCAST_FPS_CHOICES = [24, 25, 30, 50, 60] as const

export interface BroadcastProfile {
  id: string
  name: string
  /** rtmp(s)://host[:port]/app — typed by the user. Never contains the stream key. */
  serverUrl: string
  /** Optional second ingest the sink falls back to after repeated primary failures. */
  backupUrl?: string
  width: number
  height: number
  fps: number
  videoKbps: number
  /** Keyframe interval in seconds (platforms ask for 2). */
  keyframeSec: number
  preset: 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast'
}

/** Text the person may start from; they still read and confirm it. Never auto-fills a key. Not an endpoint list. */
export const BROADCAST_PRESET_TEMPLATES: ReadonlyArray<{ id: string; label: string; urlHint: string }> = [
  { id: 'custom', label: 'Custom server', urlHint: 'rtmps://your-server.example/live' }
]

export const defaultBroadcastProfile = (id: string, name: string): BroadcastProfile => ({
  id,
  name,
  serverUrl: '',
  width: 1280,
  height: 720,
  fps: 30,
  videoKbps: 3500,
  keyframeSec: 2,
  preset: 'veryfast'
})

const CTRL = /[\u0000-\u001f\u007f\s]/

/** Null when `raw` is an acceptable user-typed rtmp(s) server address, else the message to show. */
export function validateIngestUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return 'Type the server address (rtmp:// or rtmps://).'
  if (raw.length > BROADCAST_MAX_URL) return 'The server address is too long.'
  if (CTRL.test(raw)) return 'The server address has spaces or hidden characters.'
  let u: URL
  try { u = new URL(raw) } catch { return 'That is not a valid server address.' }
  if (u.protocol !== 'rtmp:' && u.protocol !== 'rtmps:') return 'Only rtmp:// and rtmps:// addresses can be used.'
  if (!u.hostname) return 'The server address needs a host name.'
  if (u.username || u.password) return 'Do not put a name or key in the address; enter the stream key in its own box.'
  if (u.search || u.hash) return 'The server address cannot have a ? or # part.'
  return null
}

/** Null when `key` is usable as a stream key (printable, no spaces), else the message. */
export function validateStreamKey(key: unknown): string | null {
  if (typeof key !== 'string' || !key) return 'Enter the stream key.'
  if (key.length > BROADCAST_MAX_KEY) return 'The stream key is too long.'
  if (CTRL.test(key)) return 'The stream key cannot contain spaces or hidden characters.'
  return null
}

const inRange = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi

/** Null when valid. Pure structural check of data from the renderer. */
export function validateBroadcastProfile(p: unknown): string | null {
  if (!p || typeof p !== 'object') return 'Invalid stream profile.'
  const o = p as Record<string, unknown>
  if (typeof o['id'] !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(o['id'])) return 'Invalid stream profile.'
  if (typeof o['name'] !== 'string' || !o['name'].trim() || o['name'].length > 80) return 'Give the stream profile a name.'
  const bad = validateIngestUrl(o['serverUrl'])
  if (bad) return bad
  if (o['backupUrl'] !== undefined && o['backupUrl'] !== '') {
    const b = validateIngestUrl(o['backupUrl'])
    if (b) return `Backup server: ${b}`
  }
  if (!inRange(o['width'], 160, 3840) || o['width'] % 2 !== 0) return 'The width must be an even number from 160 to 3840.'
  if (!inRange(o['height'], 90, 2160) || o['height'] % 2 !== 0) return 'The height must be an even number from 90 to 2160.'
  if (!inRange(o['fps'], 5, 60)) return 'The frame rate must be 5 to 60.'
  if (!inRange(o['videoKbps'], 200, 30000)) return 'The video bitrate must be 200 to 30000 kbps.'
  if (!inRange(o['keyframeSec'], 1, 10)) return 'The keyframe interval must be 1 to 10 seconds.'
  if (!['ultrafast', 'superfast', 'veryfast', 'faster', 'fast'].includes(o['preset'] as string)) return 'Invalid encoder preset.'
  return null
}

/** Keeps only the known fields (drops anything else the renderer sent, e.g. a smuggled key). */
export function cleanBroadcastProfile(p: BroadcastProfile): BroadcastProfile {
  const out: BroadcastProfile = {
    id: p.id, name: p.name.trim(), serverUrl: p.serverUrl.trim(),
    width: p.width, height: p.height, fps: p.fps, videoKbps: p.videoKbps, keyframeSec: p.keyframeSec, preset: p.preset
  }
  if (p.backupUrl && p.backupUrl.trim()) out.backupUrl = p.backupUrl.trim()
  return out
}

export interface SinkArgsOptions {
  profile: BroadcastProfile
  /** Optional: a test source instead of stdin frames (`-f lavfi` input). Null-device CI uses this. */
  testSource?: boolean
}

/**
 * ffmpeg argv for one publish attempt: raw RGBA frames on stdin (already privacy-authorized by main) → x264 → FLV on stdout.
 * ffmpeg never sees the server address or the stream key: main's RTMP publisher (`rtmpPublisher`) forwards the FLV tags, so
 * nothing secret is ever in a child's argv. Audio is a silent AAC track for now.
 */
export function buildSinkArgs(o: SinkArgsOptions): string[] {
  const p = o.profile
  const gop = Math.max(1, Math.round(p.fps * p.keyframeSec))
  const input = o.testSource
    ? ['-re', '-f', 'lavfi', '-i', `testsrc=size=${p.width}x${p.height}:rate=${p.fps}`]
    : ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${p.width}x${p.height}`, '-r', String(p.fps), '-i', 'pipe:0']
  // Audio: a silent stereo AAC track so every ingest accepts the stream (a live mic feed joins in a later stage).
  return [
    '-hide_banner', '-nostdin', '-loglevel', 'error', '-nostats',
    ...input,
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', p.preset, '-tune', 'zerolatency',
    '-b:v', `${p.videoKbps}k`, '-maxrate', `${p.videoKbps}k`, '-bufsize', `${p.videoKbps * 2}k`,
    '-g', String(gop), '-keyint_min', String(gop), '-sc_threshold', '0',
    '-flvflags', 'no_duration_filesize', '-f', 'flv', 'pipe:1'
  ]
}

export const BACKOFF_BASE_MS = 1000
export const BACKOFF_MAX_MS = 30000
export const BACKOFF_MAX_ATTEMPTS = 8
/** Attempts on the primary before the backup ingest (when set) is tried. */
export const BACKUP_AFTER_FAILURES = 3

/** Delay before reconnect attempt `attempt` (1-based): 1s, 2s, 4s … capped at 30s. `jitter` in [0,1) adds up to 20%. */
export function nextBackoffMs(attempt: number, jitter = 0): number {
  const a = Math.max(1, Math.floor(attempt))
  const base = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (a - 1))
  return Math.min(BACKOFF_MAX_MS, Math.round(base * (1 + 0.2 * Math.min(Math.max(jitter, 0), 0.999))))
}

/** Which ingest the Nth consecutive failure-driven attempt (0-based) should use. */
export function ingestForAttempt(p: BroadcastProfile, failuresInARow: number): { url: string; backup: boolean } {
  if (p.backupUrl && failuresInARow >= BACKUP_AFTER_FAILURES && Math.floor(failuresInARow / BACKUP_AFTER_FAILURES) % 2 === 1) {
    return { url: p.backupUrl, backup: true }
  }
  return { url: p.serverUrl, backup: false }
}

/** Text safe for logs/UI from child output: URLs and key-like values removed. Also strips any literal secret passed in. */
export function safeSinkText(text: string, secrets: readonly string[] = []): string {
  let t = text
  for (const s of secrets) if (s) t = t.split(s).join('[hidden]')
  return redactText(t).slice(0, 300)
}
