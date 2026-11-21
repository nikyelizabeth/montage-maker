/**
 * ST6c cp4: timecode sync settings services for the Settings section and Ctrl K. Settings are per profile in main; the
 * window never polls the service itself (status comes from main's pump). Views never call window.api directly.
 */
import { DEFAULT_TIMECODE_SYNC_SETTINGS, validateTimecodeSyncSettings, type TimecodeSyncSettings } from '../../../shared/timecodeSyncSettings'
import { validateMidiDevices, type MidiDeviceList } from '../../../shared/midiDevices'

export interface TimecodeSyncStatusView {
  source: 'off' | 'ltc' | 'mtc'; state: 'idle' | 'locking' | 'locked' | 'freewheel'; timecode: string | null; driftPpm: number
  decoded: number; errors: number; dropouts: number; leaderRunning: boolean; leaderTimecode: string | null
  running: boolean; serviceRunning: boolean; loopback: boolean
  /** MTC sender on a MIDI output (absent from an older main). error = plain reason it cannot send. */
  mtcSend?: { running: boolean; outputId: string | null; sent: number; refused: number; error: string | null }
  /** MIDI Clock leader sender (same shape as mtcSend). */
  clockSend?: { running: boolean; outputId: string | null; sent: number; refused: number; error: string | null }
}

const bridge = () => window.api.audio?.timecodeSync

export async function loadTimecodeSync(): Promise<{ settings: TimecodeSyncSettings; notice?: string }> {
  const r = (await bridge()?.get()) as { settings?: unknown; notice?: string } | undefined
  return { settings: validateTimecodeSyncSettings(r?.settings) ?? DEFAULT_TIMECODE_SYNC_SETTINGS, notice: typeof r?.notice === 'string' ? r.notice : undefined }
}

export async function saveTimecodeSync(s: TimecodeSyncSettings): Promise<{ ok: boolean; error?: string }> {
  const r = (await bridge()?.set(s)) as { ok?: boolean; error?: string } | undefined
  return r?.ok === true ? { ok: true } : { ok: false, error: r?.error ?? 'The timecode sync settings could not be saved.' }
}

export async function timecodeSyncStatus(): Promise<TimecodeSyncStatusView | null> {
  const r = (await bridge()?.status()) as TimecodeSyncStatusView | undefined
  return r && typeof r === 'object' && typeof r.state === 'string' ? r : null
}

export async function setTimecodeLoopback(on: boolean): Promise<{ ok: boolean; error?: string }> {
  const r = (await bridge()?.loopback(on)) as { ok?: boolean; error?: string } | undefined
  return r?.ok === true ? { ok: true } : { ok: false, error: r?.error ?? 'The loopback test is not available.' }
}

/** MIDI inputs / outputs for the MTC pickers (read-only device list; never opens a port). */
export async function loadMidiInputs(): Promise<MidiDeviceList | null> {
  try { return validateMidiDevices(((await window.api.audio?.midi?.setup()) as { devices?: unknown } | undefined)?.devices) } catch { return null }
}

/** Ctrl K "Toggle timecode leader": flips the LTC leader in the saved settings. */
export async function toggleTimecodeLeader(): Promise<void> {
  const { settings } = await loadTimecodeSync()
  await saveTimecodeSync({ ...settings, leader: !settings.leader })
  window.dispatchEvent(new CustomEvent(TIMECODE_SYNC_CHANGED))
}

/** Ctrl K "Toggle MIDI Clock leader": flips Send MIDI Clock in the saved settings (the output is chosen in Timecode sync settings). */
export async function toggleClockLeader(): Promise<void> {
  const { settings } = await loadTimecodeSync()
  await saveTimecodeSync({ ...settings, clockLeader: !settings.clockLeader })
  window.dispatchEvent(new CustomEvent(TIMECODE_SYNC_CHANGED))
}

/** Fired after a change made outside the Settings section (Ctrl K) so an open section reloads. */
export const TIMECODE_SYNC_CHANGED = 'mm:timecode-sync-changed'
