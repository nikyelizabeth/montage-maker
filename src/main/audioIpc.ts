/**
 * IPC for Audio Device Setup (task DAW-B2). Editor window only (default delivery); refused unless the `musicStudio` flag or the
 * test hooks are on, so a video-only install never starts the audio service or lists a device. Replies are `{ ok, ... }`.
 */
import { app, BrowserWindow, dialog, type IpcMainInvokeEvent } from 'electron'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { normalizeDevicePrefs } from '../shared/audioDevices'
import { MAX_LOOPBACK_DELAY_FRAMES, sanitizeLoudness, validateRequest } from '../shared/audioProtocol'
import { noteRepeatWireFields } from '../shared/music/noteRepeat'
import { liveInstrumentWire } from './instrumentLive'
import type { RecordOnSignalSettings } from '../shared/music/recordSafe'
import { findMeasured } from '../shared/audioRoundTrip'
import { normalizeRoundTripInput } from '../shared/roundTripInput'
import { parseMidiInputState, parseMidiOutputState, resolveMidiSelection, validateMidiDevices, validMidiInputIds } from '../shared/midiDevices'
import { SCREEN_KEYBOARD_DEVICE_ID, ScreenNoteLimiter, screenNoteToMessages } from '../shared/screenNote'
import { FLAGS } from '../shared/startup'
import { testHooksOn, testNoAudioService } from '../shared/testHooks'
import { sanitizeTrackMeters } from '../shared/trackMeters'
import { DEFAULT_ENGINE_WORKERS, normalizeEngineWorkers, resolveEngineWorkers, type EngineWorkersSetting } from '../shared/engineWorkers'
import os from 'node:os'
import { DeviceController } from './audioDevices'
import { RecordingBufferSwitcher, TakeXruns } from './audioRecordingBuffer'
import { loadRecordingPreset, saveRecordingPreset, type PresetStore } from './audioRecordingPreset'
import { RecordingSession } from './audioRecording'
import { MonitorClient } from './audio/monitorClient'
import { pathTracksFromRecording, registerMonitorClient, registerMonitorControl, setMonitorPathTracks } from './audio/monitorBridge'
import { MonitorControl, cleanMonitorPatch, defaultMonitorState } from './audio/monitorControl'
import { TunerTap } from './audioTuner'
import { audioServiceStatus, devServiceBinaryPath, getAudioService, nativeServiceOptions, serviceBinaryPath, type AudioService } from './audioService'
import { broadcast } from './ipcGuard'
import { readAppJson, userDir, writeAppJson } from './storage'
import { registerInsertPresetIpc } from './insertPresets'
import { DEFAULT_SRC_QUALITY, isSrcQuality, type SrcQuality } from '../shared/srcQuality'
import { DEFAULT_SAMPLE_STREAM_BUDGET_MB, isSampleStreamBudgetMb, type SampleStreamBudgetMb } from '../shared/sampleStreamBudget'
import path from 'node:path'
import { APP_DOMAIN, keyring } from './keyring'
import { getDataKeyHandle, inDecoy, isEncrypted } from './security'
import type { BufferKey } from './crypto'
import { RecordingStore, type Protection } from './recordingStore'
import { registerProtectedAudioOutput } from './audioProtectionMigration'
import { protectedAudioPaths } from './protectedAudioStore'
import { SpaceDesigner } from './spaceDesigner'

/** The last measured room IR (main memory only) between the wizard's measure and save steps. */
const spaceDesigner = new SpaceDesigner()
// A room recorded while a protected project was open must not outlive its lock.
keyring.onLock(() => spaceDesigner.clear())

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const testHooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const enabled = (): boolean => FLAGS.musicStudio || testHooks()
const NOT_ENABLED = { ok: false, error: 'Music Studio is not enabled in this build.' }

let ctlFor: AudioService | null = null
let ctl: DeviceController | null = null

// DAW-MC2: the "Processing threads" setting (app file `audioengine`, profile-scoped like the device choice).
async function loadEngineWorkers(): Promise<EngineWorkersSetting> {
  const v = await readAppJson<{ workers?: unknown }>('audioengine').catch(() => null)
  return normalizeEngineWorkers(v?.workers) ?? DEFAULT_ENGINE_WORKERS
}
// Node reports logical cores only; physical is taken as half (SMT), the conservative side for the auto rule.
function cpuCounts(): { logical: number; physical: number } {
  const logical = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length
  return { logical, physical: Math.max(1, Math.floor(logical / 2)) }
}

/** PQ-1: where the service writes its content-free native crash record (the app's existing log folder, only if it exists). */
function crashDirArgs(): string[] {
  const dir = path.join(app.getPath('userData'), 'logs')
  return fs.existsSync(dir) ? ['--crash-dir', dir] : []
}

/**
 * DAW-E3d: where sandboxed plugin slots are staged (Mirage-owned, plugin binaries only) and the installed host they copy.
 * The service gets the root as --plugin-stage-root and only ever grants a container access below it. Null = no service.
 */
export function pluginSlotStaging(): { root: string; hostExe: string } | null {
  const opts = nativeServiceOptions([devServiceBinaryPath(app.getAppPath()), serviceBinaryPath(process.resourcesPath)], fs.existsSync)
  if (!opts) return null
  return { root: path.join(app.getPath('userData'), 'plugin-slots'), hostExe: path.join(path.dirname(opts.command), 'mm-plugin-host.exe') }
}
function stageRootArgs(): string[] {
  const s = pluginSlotStaging()
  if (!s) return []
  try {
    fs.mkdirSync(s.root, { recursive: true })
    return fs.lstatSync(s.root).isDirectory() && !fs.lstatSync(s.root).isSymbolicLink() ? ['--plugin-stage-root', s.root] : []
  } catch {
    return []
  }
}

/** The app's one audio service, created on first use. Music workspaces only: refused (no process started) unless the flag or test hooks are on. */
export function musicAudioService(): { svc: AudioService } | { error: string } {
  if (recordingLocks) return { error: 'This audio workspace is locking.' }
  if (!enabled()) return { error: NOT_ENABLED.error }
  if (testNoAudioService(process.env, app.isPackaged)) return { error: 'engine stopped' }
  const opts = nativeServiceOptions([devServiceBinaryPath(app.getAppPath()), serviceBinaryPath(process.resourcesPath)], fs.existsSync)
  if (!opts) return { error: 'The audio engine is not installed in this build.' }
  const svc = getAudioService(() => ({
    ...opts,
    // `--instruments` is the product capability for instrument sources (DAW-D8c 7d-i); it does not enable test devices.
    args: [...(opts.args ?? []), ...(testHooks() ? ['--test-hooks'] : []), ...(testHooks() && process.env['MM_TEST_STREAM_RECORDING'] === '1' ? ['--stream-test-recording'] : []), ...(FLAGS.musicStudio ? ['--instruments'] : []), ...crashDirArgs(), ...stageRootArgs()],
    // Test-only spawn counter (journey 2 asserts it stays 0): one line per spawn appended to MM_TEST_SPAWN_LOG.
    ...(testHooks() && process.env['MM_TEST_SPAWN_LOG'] ? { onSpawn: () => fs.appendFileSync(process.env['MM_TEST_SPAWN_LOG']!, 'spawn\n') } : {}),
    // REVIEW-1.6.15 M2: a service that stops or dies mid-take sends no final recStatus, so windows would show REC (and block
    // Music Video locates) forever. Tell them the take is over: the last report with recording false (same tracks).
    onStatus: (status) => {
      const last = rec?.state.last
      if ((status === 'restarting' || status === 'unavailable' || status === 'stopped') && last?.recording) {
        broadcast('audio:rec:status', { ...last, recording: false })
      }
    },
    onEvent: (e) => {
      if (e.name === 'deviceState') {
        if (ctl && debugNullHold) {
          // Keep the synthetic open key from audio:debugNull until the next real open/close from the UI.
          ;(ctl as unknown as { current: typeof debugNullHold }).current = debugNullHold
          ctl.onState?.(debugNullHold)
        } else if (ctl) ctl.handleEvent('deviceState', e.data) // broadcasts through ctl.onState
        else broadcast('audio:state', undefined)
      } else if (e.name === 'meters') {
        const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0)
        // `loudness` (with `scopes`) only while the service's loudness tap is on (switched by the mastering panel).
        const loudness = sanitizeLoudness(e.data['loudness'])
        broadcast('audio:meters', { outputPeak: n(e.data['outputPeak']), inputPeak: n(e.data['inputPeak']), tracks: sanitizeTrackMeters(e.data['tracks']), ...(loudness ? { loudness } : {}) })
      }
    }
  }))
  return { svc }
}

function controller(): { c: DeviceController } | { error: string } {
  const k = musicAudioService()
  if ('error' in k) return k
  const svc = k.svc
  if (svc !== ctlFor || !ctl) {
    ctlFor = svc
    ctl = new DeviceController(svc, 'JUCE native service')
    // DAW-ASIO2 §9: an ASIO driver that disappears falls back to WASAPI, but never while a take is open.
    ctl.allowAutoFallback = () => !rec?.hasOpenTake
    // DAW-MC2: graph worker threads for the next open, from the saved setting (default auto = single thread until enabled).
    ctl.workersFor = async (bufferFrames) => resolveEngineWorkers(await loadEngineWorkers(), cpuCounts(), bufferFrames)
    // DAW-ASIO2c §5: never measure during an open take; results live in the profile's app files (encrypted with it).
    ctl.allowMeasure = () => !rec?.hasOpenTake
    ctl.roundTripStore = {
      read: async () => (await readAppJson<{ roundTrips?: unknown }>('audioroundtrips'))?.roundTrips ?? null,
      write: (list) => writeAppJson('audioroundtrips', { formatVersion: 1, roundTrips: list })
    }
    ctl.onState = (s) => broadcast('audio:state', s)
  }
  return { c: ctl }
}

// "Use low-latency buffer while recording": saved next to the device choice (encrypted in a protected profile).
const presetStore: PresetStore = { read: () => readAppJson<unknown>('audiorecpreset'), write: (v) => writeAppJson('audiorecpreset', v) }
// ME-6: sample-rate conversion quality for LIVE preview only. Export, bounce and freeze keep 'highest'. Default 'highest'.
let liveSrcQuality: SrcQuality = DEFAULT_SRC_QUALITY
let srcQualityLoaded = false
async function loadSrcQuality(): Promise<SrcQuality> {
  if (!srcQualityLoaded) {
    const v = await readAppJson<{ quality?: unknown }>('audiosrcquality').catch(() => null)
    if (v && isSrcQuality(v.quality)) liveSrcQuality = v.quality
    srcQualityLoaded = true
  }
  return liveSrcQuality
}
/** Read by the live clip pump at each decode; the cached value is refreshed by 'audio:srcQuality:get/set'. */
export const getLiveSrcQuality = (): SrcQuality => {
  if (!srcQualityLoaded) void loadSrcQuality()
  return liveSrcQuality
}
// R12b: RAM for long sampler samples that play from disk (MiB, app setting; encrypted in a protected profile like the others).
let sampleStreamMb: SampleStreamBudgetMb = DEFAULT_SAMPLE_STREAM_BUDGET_MB
let sampleStreamLoaded = false
async function loadSampleStreamMb(): Promise<SampleStreamBudgetMb> {
  if (!sampleStreamLoaded) {
    const v = await readAppJson<{ budgetMb?: unknown }>('audiosamplestream').catch(() => null)
    if (v && isSampleStreamBudgetMb(v.budgetMb)) sampleStreamMb = v.budgetMb
    sampleStreamLoaded = true
  }
  return sampleStreamMb
}
/** Bytes; read by the sample streamer when it first streams on a (re)started service. */
export const getSampleStreamBudgetBytes = (): number => {
  if (!sampleStreamLoaded) void loadSampleStreamMb()
  return sampleStreamMb * 1024 * 1024
}
const takeXruns = new TakeXruns()
let switcherFor: DeviceController | null = null
let switcher: RecordingBufferSwitcher | null = null
function bufferSwitcher(c: DeviceController): RecordingBufferSwitcher {
  if (c !== switcherFor || !switcher) {
    switcherFor = c
    switcher = new RecordingBufferSwitcher(
      { get state() { return c.state }, reportedSizes: () => c.reportedOutputSizes(), open: (choice) => c.open(choice) },
      () => loadRecordingPreset(presetStore),
      async () => normalizeDevicePrefs(await readAppJson<unknown>('audiodevices').catch(() => null))?.bufferFrames
    )
  }
  return switcher
}
/** Re-evaluates the recording buffer after arm/monitor/configure/stop. Never throws: the track reply must not depend on it. */
async function syncRecordingBuffer(): Promise<{ bufferNotice?: string }> {
  try {
    const k = controller()
    const r = rec
    if ('error' in k || !r) return {}
    const rep = await bufferSwitcher(k.c).sync(() => ({ armedOrMonitoring: r.state.setup.some((s) => s.armed || s.monitor !== 'off'), takeActive: r.hasOpenTake }))
    const text = rep.error ?? rep.notice
    return text ? { bufferNotice: text } : {}
  } catch {
    return {}
  }
}

/** Test hooks only: the rate of the manual null clock opened by `audio:debugNull` (null otherwise). */
let debugNullRate: number | null = null
/** While set, ignore native deviceState events so a late "closed" after openNullDevice cannot wipe the synthetic open key used for Measure. */
let debugNullHold: import('../shared/audioDevices').DeviceState | null = null
let recFor: AudioService | null = null
let rec: RecordingSession | null = null
/** MX-2i cp3a: monitor section / cues / talkback; the settings carry over to a replaced service. */
let monCtl: MonitorControl | null = null
let recordingOperations = 0
const recordingOperationWaiters = new Set<() => void>()
let changingProtection = false
let recordingLocks = 0
export class RecordingProtectionBusyError extends Error {}
let onRecordingIdle: () => void = () => {}
export const setRecordingIdleListener = (listener: () => void): void => { onRecordingIdle = listener }

/** Excludes starts, finalization and plaintext export while a protection change is running. */
export async function withIdleRecording<T>(change: () => Promise<T>): Promise<T> {
  if (changingProtection || recordingLocks) throw new RecordingProtectionBusyError('A protection change is already running.')
  if (recordingOperations || rec?.hasOpenTake) throw new RecordingProtectionBusyError('Stop recording and let the take finish before changing protection.')
  changingProtection = true
  try {
    return await change()
  } finally {
    changingProtection = false
  }
}

async function recordingOperation<T>(run: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  if (changingProtection || recordingLocks) return { ok: false, error: 'Wait for the protection change to finish.' }
  recordingOperations++
  try {
    return await run()
  } finally {
    recordingOperations--
    if (!recordingOperations) {
      for (const resolve of recordingOperationWaiters) resolve()
      recordingOperationWaiters.clear()
    }
    if (!recordingOperations && !rec?.hasOpenTake) onRecordingIdle()
  }
}

/**
 * Recording (DAW-C2b). Available only with the test hooks until the crash-safe capture sink (DAW-C5) exists: nothing a user can
 * reach records, and the renderer is told `available: false` so it shows no record controls.
 */
function recording(): { r: RecordingSession } | { error: string } {
  const k = musicAudioService()
  if ('error' in k) return k
  if (k.svc !== recFor || !rec) {
    recFor = k.svc
    const mon = new MonitorClient(k.svc)
    registerMonitorClient(mon) // MX-2e: PDC notices from the playback session reach it
    monCtl = new MonitorControl(k.svc, monCtl ? { ...monCtl.state, talkbackOn: false } : undefined)
    registerMonitorControl(monCtl)
    rec =new RecordingSession(k.svc, {
      available: enabled,
      onSetup: (tracks, setup) => mon.syncRecording(tracks, setup),
      capture: {
        store: recordingStore(),
        mediaDir: path.join(app.getPath('userData'), 'recordings', 'media'),
        sampleRate: () => {
          const s = ctl?.state
          return s && s.state === 'open' && s.sampleRate > 0 ? s.sampleRate : debugNullRate
        }
      }
    })
    rec.onStatus((s) => broadcast('audio:rec:status', s))
    rec.onNotice((reason, message) => broadcast('audio:rec:notice', { reason, message }))
  }
  return { r: rec }
}

/**
 * Lock / logout while recording (DAW-C9): called from the lock's `beforeLock` hook while the key is still held. The key copy is
 * pinned synchronously, so the returned promise (which the lock does not wait for) can still seal and flush what was captured.
 */
export async function stopRecordingSafely(reason: 'lock' | 'project' | 'logout' | 'quit', appFlushKey?: BufferKey | null): Promise<void> {
  if (!rec) return
  if (reason === 'project') {
    // Unlike synchronous profile revocation, explicit project-key removal can fail closed.
    // Do not destroy a key after a rejected stop or a failed final flush.
    const take = await rec.safeStop(reason)
    if (take?.error) throw new Error('The recording could not be fully saved. Its project key was kept; retain the recording for recovery.')
    return
  }
  const stopped = rec.safeStop(reason, appFlushKey ? { domain: APP_DOMAIN, key: appFlushKey } : undefined).catch(() => null)
  if (reason === 'lock') {
    await stopped
    return
  }
  // The journal stays recoverable if the engine or disk stalls during shutdown.
  let timer: NodeJS.Timeout | undefined
  try {
    await Promise.race([stopped, new Promise<void>((resolve) => { timer = setTimeout(resolve, 5000) })])
  } finally {
    clearTimeout(timer)
  }
}
/** A project lock must pin/drain its recording before dropping the key, and admit no new audio workspace meanwhile. */
export async function withStoppedRecording<T>(change: () => Promise<T>): Promise<T> {
  recordingLocks++
  try {
    // A start can be awaiting its store/native reply before it owns a writer. Exclude new
    // operations synchronously, then let admitted work settle before draining that writer.
    // Never time out into key destruction while an admitted start is still pending.
    if (recordingOperations) await new Promise<void>(resolve => recordingOperationWaiters.add(resolve))
    await stopRecordingSafely('project')
    return await change()
  } finally { recordingLocks-- }
}

/**
 * Takes live in the profile's private data folder. The protection follows the app vault: once it is encrypted, every block is sealed
 * with the vault key (the keyring's app domain) before it is written, and recording is refused while the vault is locked.
 */
let store: RecordingStore | null = null
let recordingProjectDomain: string | null = null
export const activeAudioProtectionDomain = (): string | null => recordingProjectDomain ?? (isEncrypted() ? APP_DOMAIN : null)
export function setRecordingProjectDomain(domain: string | null): void {
  if (domain !== null && (!/^[0-9a-f]{32}$/.test(domain) || domain === APP_DOMAIN)) throw new Error('Invalid recording project domain.')
  recordingProjectDomain = domain
}
/** DAW-D3: the MIDI inputs the person selected in this session (main-owned; the renderer never names routes for a take). */
let selectedInputs: string[] = []
export const selectedMidiInputs = (): readonly string[] => selectedInputs
/** The protection the open project/profile implies for newly written private data (recordings, MIDI take journals). */
export function currentRecordingProtection(): Protection {
  const domain = recordingProjectDomain
  return domain ? { protected: true, domain, key: () => keyring.handleFor(domain, 'project') }
    : isEncrypted() ? { protected: true, domain: APP_DOMAIN, key: () => getDataKeyHandle() } : { protected: false }
}
function recordingStore(): RecordingStore {
  store ??= new RecordingStore(path.join(app.getPath('userData'), 'recordings'), currentRecordingProtection, (domain) => domain === APP_DOMAIN ? getDataKeyHandle() : keyring.handleFor(domain, 'project'), registerProtectedAudioOutput, (domain, id) => {
    const ref = `mmaudio:${domain}:${id}`
    const p = protectedAudioPaths(ref)
    return { ref, file: p.file, metadata: p.metadata }
  })
  return store
}

const recoveredDir = (): string => path.join(app.getPath('userData'), 'recovered-takes')

function registerRecordingIpc(handle: Handle): void {
  const wrap = (fn: (r: RecordingSession, ...a: unknown[]) => Promise<unknown> | unknown) => async (_e: unknown, ...a: unknown[]): Promise<unknown> => {
    const k = recording()
    if ('error' in k) return { ok: false, error: k.error }
    return fn(k.r, ...a)
  }
  const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
  // Whether the record controls may be shown. Does not start the engine.
  handle('audio:rec:available', () => ({ ok: true, available: enabled() }))
  // Interrupted takes and completed raw fallbacks without proven durable placement. Never merged/deleted without a choice.
  handle('audio:rec:recoverable', async () => {
    if (!enabled()) return { ok: false, error: NOT_ENABLED.error }
    const takes = await recordingStore().scan()
    return {
      ok: true,
      takes: takes.map((t) => ({
        id: t.id,
        createdAt: t.journal?.createdAt ?? null,
        seconds: t.journal && t.journal.sampleRate > 0 ? Math.max(0, ...t.tracks.map((x) => x.frames)) / t.journal.sampleRate : null,
        tracks: t.tracks.map((x) => ({ frames: x.frames, damaged: x.damagedBytes > 0 })),
        problems: t.problems,
        locked: t.locked,
        placementPending: t.journal?.state === 'stopped' && t.journal.needsPlacement === true
      }))
    }
  })
  handle('audio:rec:keep', (_e: unknown, id: unknown) => recordingOperation(async () => {
    if (!enabled()) return { ok: false, error: NOT_ENABLED.error }
    if (typeof id !== 'string') return { ok: false, error: 'Bad take.' }
    try {
      return { ok: true, files: await recordingStore().keep(id, recoveredDir()) }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  }))
  handle('audio:rec:discard', async (_e: unknown, id: unknown) => {
    if (!enabled()) return { ok: false, error: NOT_ENABLED.error }
    if (typeof id !== 'string') return { ok: false, error: 'Bad take.' }
    try {
      await recordingStore().discard(id)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })
  handle('audio:rec:configure', wrap(async (r, tracks, graphTracks) => {
    const res = await r.configure(tracks)
    // MX-2f cp0: which graph track each recording track feeds, so monitor sources follow that track's PDC latency.
    if (res.ok) setMonitorPathTracks(pathTracksFromRecording(graphTracks, r.state.tracks.length))
    return res.ok ? { ...res, ...(await syncRecordingBuffer()) } : res
  }))
  handle('audio:rec:track', wrap(async (r, track, change) => {
    const c = obj(change)
    // recordSafe / recordOnSignal are checked by validateRequest inside setTrack (unknown shapes are refused, never coerced).
    const res = await r.setTrack(track, {
      armed: c['armed'] as boolean | undefined, gain: c['gain'] as number | undefined, monitor: c['monitor'] as 'off' | 'software' | undefined,
      recordSafe: c['recordSafe'] as boolean | undefined, recordOnSignal: c['recordOnSignal'] as RecordOnSignalSettings | undefined
    })
    return res.ok ? { ...res, ...(await syncRecordingBuffer()) } : res
  }))
  // MX-2i cp3a: monitor section, cue mixes, talkback, feedback guard. `get` never starts the service.
  handle('audio:monitor:get', () => ({ ok: true, state: monCtl?.state ?? defaultMonitorState() }))
  handle('audio:monitor:set', wrap(async (_r, raw) => {
    const p = cleanMonitorPatch(raw)
    if (!p || !monCtl) return { ok: false, error: 'Bad monitor settings.' }
    await monCtl.update(p)
    return { ok: true, state: monCtl.state, status: await monCtl.status() }
  }))
  handle('audio:monitor:talkback', wrap(async (_r, action) => {
    if ((action !== 'press' && action !== 'release') || !monCtl) return { ok: false, error: 'Bad talkback action.' }
    const status = await monCtl.talkback(action)
    return { ok: true, state: monCtl.state, status }
  }))
  handle('audio:monitor:status', wrap(async () => (monCtl ? { ok: true, state: monCtl.state, status: await monCtl.status() } : { ok: false, error: 'Monitoring is not running.' })))
  handle('audio:monitor:clearFeedback', wrap(async () => (monCtl ? { ok: true, state: monCtl.state, status: await monCtl.clearFeedback() } : { ok: false, error: 'Monitoring is not running.' })))
  handle('audio:rec:start', wrap(async (r, raw) => {
    // Set before any await: a queued buffer switch re-checks this right before it reopens the device, and one already reopening is waited for.
    const sw = ctl ? bufferSwitcher(ctl) : null
    sw?.beginStart()
    try {
    await sw?.whenIdle()
    const dev = await ctl?.refreshState().catch(() => null)
    if (dev) takeXruns.start(dev.xruns) // dropouts of this take = device count now minus the count at start
    const res = await recordingOperation(() => {
      // The window comes from the renderer: only known numeric fields are passed on (the session and the service check them again).
      const o = obj(raw)
      const w = obj(o['window'])
      const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined)
      return r.start({
        window: { punchIn: num(w['punchIn']), punchOut: num(w['punchOut']), loopStart: num(w['loopStart']), loopEnd: num(w['loopEnd']) },
        playFrom: num(o['playFrom']),
        play: typeof o['play'] === 'boolean' ? o['play'] : undefined
      })
    })
    if ((res as { ok?: boolean }).ok === false) takeXruns.end(0)
    return res
    } finally {
      sw?.endStart() // from here `hasOpenTake` guards the take
    }
  }))
  handle('audio:rec:stop', wrap(async (r) => {
    const res = await recordingOperation(() => r.stop())
    const dev = await ctl?.refreshState().catch(() => null)
    const xruns = takeXruns.end(dev?.xruns ?? 0)
    // The take is over: return to the normal size when nothing is armed. Not awaited (the stop reply matters); retried briefly while the take is still finalizing.
    void (async () => {
      for (let i = 0; i < 25 && r.hasOpenTake; i++) await new Promise((x) => setTimeout(x, 200))
      await syncRecordingBuffer()
    })()
    return xruns !== null && typeof res === 'object' && res !== null ? { ...res, xruns } : res
  }))
  handle('audio:rec:status', wrap(async (r) => {
    const res = await r.status()
    const n = takeXruns.read(ctl?.state.xruns ?? 0)
    return n !== null && res.ok ? { ...res, xruns: n } : res
  }))
}

/** MU-7b tuner: analysis only, never monitored or stored. Editor window only; refused unless the musicStudio flag or test hooks are on. */
let tunerFor: AudioService | null = null
let tuner: TunerTap | null = null
function registerTunerIpc(handle: Handle): void {
  const tap = async (): Promise<TunerTap> => {
    const k = musicAudioService()
    if ('error' in k) throw new Error(k.error)
    if (!(await k.svc.ensureStarted())) throw new Error('The audio engine is unavailable.')
    if (k.svc !== tunerFor || !tuner) {
      tunerFor = k.svc
      tuner = new TunerTap(k.svc)
    }
    return tuner
  }
  const safe = (run: () => Promise<unknown>) => async (): Promise<unknown> => { try { return await run() } catch (e) { return { ok: false, error: (e as Error).message } } }
  handle('audio:tuner:start', safe(async () => {
    const started = await (await tap()).start()
    return started ? { ok: true } : { ok: false, error: 'The audio input is not open. Choose an input in device setup.' }
  }))
  handle('audio:tuner:stop', safe(async () => {
    await tuner?.stop()
    return { ok: true }
  }))
  handle('audio:tuner:read', safe(async () => {
    if (!tuner?.active) return { ok: false, error: 'The tuner is not running.' }
    const r = await tuner.read()
    return r ? { ok: true, reading: r } : { ok: false, error: 'No input reading.' }
  }))
}

export function registerAudioIpc(handle: Handle): void {
  registerTunerIpc(handle)
  const midiService = async () => {
    const k = musicAudioService()
    if ('error' in k) throw new Error(k.error)
    if (!(await k.svc.ensureStarted())) throw new Error('The audio engine is unavailable.')
    return k.svc
  }
  const midiWrap = (run: () => Promise<unknown>) => async () => { try { return await run() } catch (e) { return { ok: false, error: (e as Error).message } } }
  handle('audio:midi:setup', midiWrap(async () => {
    const svc = await midiService()
    const reply = await svc.request({ type: 'midiDevices' })
    if (!reply.ok) return { ok: false, error: reply.error }
    const devices = validateMidiDevices(reply.result)
    if (!devices) return { ok: false, error: 'The MIDI device list could not be read safely.' }
    const saved = await readAppJson<Record<string, unknown>>('midi-devices') ?? { formatVersion: 1, inputs: [], outputs: [] }
    const selection = resolveMidiSelection(saved, devices)
    if (!selection || saved.formatVersion !== 1) return { ok: false, error: 'Saved MIDI preferences are invalid or from an unsupported format. They have been kept unchanged.' }
    selectedInputs = Array.isArray(saved['inputs']) ? [...saved['inputs']] : []
    const state = await svc.request({ type: 'midiInputState' })
    if (!state.ok) return { ok: false, error: state.error }
    const parsed = parseMidiInputState(state.result)
    const outputReply = await svc.request({ type: 'midiOutputState' })
    const outputState = outputReply.ok ? parseMidiOutputState(outputReply.result) : null
    return parsed && outputState ? { ok: true, devices, saved, selection, state: parsed, outputState } : { ok: false, error: 'The MIDI device state could not be read safely.' }
  }))
  const selectMidi = async (ids: unknown, remember: boolean) => {
    if (!validMidiInputIds(ids)) return { ok: false, error: 'The MIDI input selection is invalid.' }
    const svc = await midiService()
    return withIdleRecording(async () => {
      const saved = await readAppJson<Record<string, unknown>>('midi-devices') ?? { formatVersion: 1, inputs: [], outputs: [] }
      if (saved.formatVersion !== 1 || !resolveMidiSelection(saved, { inputs: [], outputs: [] })) return { ok: false, error: 'The saved MIDI format is unsupported or invalid and has been kept unchanged.' }
      const reply = await svc.request({ type: 'midiInputSelect', ids })
      // Remember explicit intent even when hardware is absent; never choose a substitute.
      if (remember) await writeAppJson('midi-devices', { ...saved, formatVersion: 1, writerVersion: app.getVersion(), inputs: ids })
      if (!reply.ok) return { ok: false, error: reply.error }
      const state = parseMidiInputState(reply.result)
      if (state) selectedInputs = [...ids]
      return state ? { ok: true, state } : { ok: false, error: 'The MIDI input state could not be read safely.' }
    })
  }
  handle('audio:midi:selectInputs', async (_e, ids: unknown) => { try { return await selectMidi(ids, true) } catch (e) { return { ok: false, error: (e as Error).message } } })
  handle('audio:midi:disconnectInputs', midiWrap(() => selectMidi([], false)))
  const selectOutputs = async (ids: unknown, remember: boolean) => {
    if (!validMidiInputIds(ids)) return { ok: false, error: 'The MIDI output selection is invalid.' }
    const svc = await midiService()
    return withIdleRecording(async () => {
      const saved = await readAppJson<Record<string, unknown>>('midi-devices') ?? { formatVersion: 1, inputs: [], outputs: [] }
      if (saved.formatVersion !== 1 || !resolveMidiSelection(saved, { inputs: [], outputs: [] })) return { ok: false, error: 'The saved MIDI format is unsupported or invalid and has been kept unchanged.' }
      const reply = await svc.request({ type: 'midiOutputSelect', ids })
      if (remember) await writeAppJson('midi-devices', { ...saved, formatVersion: 1, writerVersion: app.getVersion(), outputs: ids })
      if (!reply.ok) return { ok: false, error: reply.error }
      const state = parseMidiOutputState(reply.result)
      return state ? { ok: true, state } : { ok: false, error: 'The MIDI output state could not be read safely.' }
    })
  }
  handle('audio:midi:selectOutputs', async (_e, ids: unknown) => { try { return await selectOutputs(ids, true) } catch (e) { return { ok: false, error: (e as Error).message } } })
  handle('audio:midi:disconnectOutputs', midiWrap(() => selectOutputs([], false)))
  handle('audio:midi:outputState', midiWrap(async () => {
    const reply = await (await midiService()).request({ type: 'midiOutputState' })
    if (!reply.ok) return { ok: false, error: reply.error }
    const state = parseMidiOutputState(reply.result)
    return state ? { ok: true, state } : { ok: false, error: 'The MIDI output state could not be read safely.' }
  }))
  handle('audio:midi:inputState', midiWrap(async () => {
    const svc = await midiService(), reply = await svc.request({ type: 'midiInputState' })
    if (!reply.ok) return { ok: false, error: reply.error }
    const state = parseMidiInputState(reply.result)
    return state ? { ok: true, state } : { ok: false, error: 'The MIDI input state could not be read safely.' }
  }))
  handle('audio:midi:debugInput', async (_e, messages: number[][]) => {
    if (!testHooks()) return { ok: false, error: 'Not available.' }
    try { return await (await midiService()).request({ type: 'midiInputInject', deviceId: 'mm-test-midi-input', messages }) }
    catch (e) { return { ok: false, error: (e as Error).message } }
  })
  // On-screen keyboard: validated, rate-limited, fixed virtual device, same input queue as hardware MIDI. No disk writes.
  const screenLimiter = new ScreenNoteLimiter()
  handle('audio:midi:screenNote', async (_e, events: unknown) => {
    const messages = screenNoteToMessages(events)
    if (!messages) return { ok: false, error: 'Invalid on-screen keyboard note.' }
    if (!enabled()) return NOT_ENABLED
    if (!screenLimiter.allow(messages.length, Date.now())) return { ok: false, error: 'Too many keyboard events.' }
    try {
      if (!selectedInputs.includes(SCREEN_KEYBOARD_DEVICE_ID)) {
        // Join the screen input to the current selection without remembering it. Refused while a take is open (selection is frozen).
        const joined = await selectMidi([...selectedInputs, SCREEN_KEYBOARD_DEVICE_ID], false)
        if (!(joined as { ok?: boolean }).ok) return joined
      }
      const reply = await (await midiService()).request({ type: 'midiInputInject', deviceId: SCREEN_KEYBOARD_DEVICE_ID, messages })
      return reply.ok ? { ok: true } : { ok: false, error: reply.error }
    } catch (e) { return { ok: false, error: (e as Error).message } }
  })
  handle('audio:midi:devices', async () => {
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error }
    if (!(await k.svc.ensureStarted())) return { ok: false, error: 'The audio engine is unavailable.' }
    const reply = await k.svc.request({ type: 'midiDevices' })
    if (!reply.ok) return { ok: false, error: reply.error }
    const devices = validateMidiDevices(reply.result)
    return devices ? { ok: true, devices } : { ok: false, error: 'The MIDI device list could not be read safely.' }
  })
  // Master loudness + scopes tap (mastering panel). Only switches a running engine: metering never starts the audio service.
  handle('audio:loudnessTap', async (_e, on: unknown) => {
    if (typeof on !== 'boolean') return { ok: false, error: 'bad loudness flag' }
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error }
    if (k.svc.status !== 'ready') return { ok: false, error: 'The audio engine is not running.' }
    const reply = await k.svc.request({ type: 'loudnessTap', on })
    if (!reply.ok) return { ok: false, error: reply.error }
    return { ok: true, loudness: sanitizeLoudness(reply.result) }
  })
  // R14xbb: Labs note-repeat settings → engine `noteRepeatSet`. Never starts the service (video-only stays service-free).
  // When Labs is off or there is no published instrument host, publishes enabled:false. enginePath=true only when enabled landed.
  // The renderer sends the track ID; the wire track comes from the running host's own map (a track it does not play = off).
  handle('audio:noteRepeat:set', async (_e, raw: unknown) => {
    if (!enabled()) return { ok: false, error: NOT_ENABLED.error, published: false, enginePath: false }
    const body = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
    if (!body) return { ok: false, error: 'invalid note repeat settings', published: false, enginePath: false }
    const wired = noteRepeatWireFields(body, liveInstrumentWire)
    if (!wired.ok) return { ok: false, error: wired.error, published: false, enginePath: false }
    const checked = validateRequest({ ...wired.fields, type: 'noteRepeatSet', id: 1 })
    if (!checked.ok) return { ok: false, error: checked.error, published: false, enginePath: false }
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error, published: false, enginePath: false }
    if (k.svc.status !== 'ready') return { ok: true, published: false, enginePath: false }
    const req = checked.value as Extract<typeof checked.value, { type: 'noteRepeatSet' }>
    let enabledOut = req.enabled
    let trackOut = req.track
    try {
      const st = await k.svc.request({ type: 'instrumentStatus' })
      const state = st.ok && st.result && typeof st.result['state'] === 'string' ? st.result['state'] : 'none'
      if (state !== 'active') {
        enabledOut = false
        trackOut = 0
      }
    } catch {
      enabledOut = false
      trackOut = 0
    }
    const reply = await k.svc.request({
      type: 'noteRepeatSet',
      enabled: enabledOut,
      track: trackOut,
      rate: req.rate,
      swing: req.swing,
      gate: req.gate,
      velocityFollow: req.velocityFollow,
      fixedVelocity: req.fixedVelocity,
      bpm: req.bpm
    })
    if (!reply.ok) return { ok: false, error: reply.error, published: false, enginePath: false }
    return { ok: true, published: true, enginePath: enabledOut === true }
  })
  registerRecordingIpc(handle)
  const wrap =(fn: (c: DeviceController, ...a: unknown[]) => Promise<unknown> | unknown) => async (_e: unknown, ...a: unknown[]): Promise<unknown> => {
    const k = controller()
    if ('error' in k) return { ok: false, error: k.error }
    return fn(k.c, ...a)
  }
  // Test hooks only: the native null clock reports "closed", so a state read would wipe the synthetic open key of
  // audio:debugNull (the music Record panel polls measuredRoundTrip). Read-only handlers keep the held state instead.
  const refreshUnlessHeld = async (c: DeviceController): Promise<unknown> => {
    if (!debugNullHold) return c.refreshState()
    ;(c as unknown as { current: typeof debugNullHold }).current = debugNullHold
    return debugNullHold
  }
  handle('audio:backends', wrap((c) => c.backends(true)))
  handle('audio:devices', wrap((c, backend, refresh) => c.devices(backend, refresh === true)))
  // The person's own device change replaces any switch made for recording: nothing is restored over it.
  // Both wait for a buffer switch in progress and are refused while a take is open (a reopen closes the device).
  const takeOpen = { ok: false, error: 'Stop recording before changing the audio device.' }
  handle('audio:open', wrap(async (c, choice) => {
    if (rec?.hasOpenTake) return takeOpen
    await switcher?.whenIdle()
    switcher?.reset()
    takeXruns.reopened()
    debugNullHold = null
    debugNullRate = null
    return c.open(choice)
  }))
  handle('audio:close', wrap(async (c) => {
    if (rec?.hasOpenTake) return takeOpen
    await switcher?.whenIdle()
    switcher?.reset()
    debugNullHold = null
    debugNullRate = null
    return c.close()
  }))
  handle('audio:tone', wrap((c, on) => c.tone(on)))
  // DAW-ASIO2 §7: the ASIO driver's own settings window; refused while a take is open (a change there re-opens the device).
  handle('audio:controlPanel', wrap(async (c) => {
    if (rec?.hasOpenTake) return takeOpen
    return c.controlPanel()
  }))
  // DAW-ASIO2c §5: "Measure round trip…" and the stored results (the renderer shows Measured / Reported / not measured).
  handle('audio:measureRoundTrip', wrap(async (c, inputChannel) => {
    if (rec?.hasOpenTake) return { ok: false, error: 'Stop recording before measuring the round trip.' }
    await switcher?.whenIdle()
    return c.measureRoundTrip(undefined, normalizeRoundTripInput(inputChannel))
  }))
  // R12b-hardware-inserts: ping a hardware insert (impulse on its send pair, recorded on its return input). Integers only;
  // the device manager range-checks them again.
  handle('audio:pingHardwareInsert', wrap(async (c, sendOutput, returnInput) => {
    if (rec?.hasOpenTake) return { ok: false, error: 'Stop recording before measuring the hardware insert.' }
    await switcher?.whenIdle()
    return c.pingHardwareInsert(typeof sendOutput === 'number' ? sendOutput : NaN, typeof returnInput === 'number' ? returnInput : NaN)
  }))
  // Acoustic Space Designer: measure a room (sweep out, microphone in; the IR stays in main memory), preview edits, and save
  // it as project audio (encrypted for a protected project or profile). The renderer adds the returned source and preset.
  handle('audio:space:measure', wrap(async (c, opts) => {
    if (rec?.hasOpenTake) return { ok: false, error: 'Stop recording before measuring a room.' }
    await switcher?.whenIdle()
    return spaceDesigner.measure(c, opts)
  }))
  handle('audio:space:preview', wrap((_c, edit) => {
    const v = spaceDesigner.preview(edit)
    return v ? { ok: true, value: v } : { ok: false, error: 'Measure a room first.' }
  }))
  handle('audio:space:save', wrap((_c, req) => spaceDesigner.save(req, activeAudioProtectionDomain(), registerProtectedAudioOutput)))
  handle('audio:space:clear', wrap(() => { spaceDesigner.clear(); return { ok: true } }))
  // DAW-ASIO2d: the stored measurement for the OPEN backend + driver + buffer + rate (null when none or no device is open).
  // Read only: nothing is opened, measured or written. The Record panel hands it to latencyIndicator for take compensation.
  handle('audio:measuredRoundTrip', wrap(async (c) => {
    await refreshUnlessHeld(c)
    const key = c.roundTripKeyNow()
    return { ok: true, value: key ? (findMeasured(await c.roundTrips(), key) ?? null) : null }
  }))
  // Test hooks only (unpackaged app with isolated data): a manual null clock that carries a deterministic input signal, and a way to
  // move it. Lets the in-app harness record and force-quit without audio hardware. Never reachable in a normal build.
  // DAW-D18b: `{ realtime: true }` opens the paced null clock instead (runs at wall time, same test inputs) for busy-UI capture soaks.
  handle('audio:debugNull', async (_e: unknown, channels: unknown, opts: unknown) => {
    if (!testHooks()) return { ok: false, error: 'Not available.' }
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error }
    if (typeof channels !== 'number' || !Number.isInteger(channels) || channels < 0 || channels > 8) return { ok: false, error: 'Bad channel count.' }
    // Optional: realtime clock + loopbackDelayFrames (test-only cable delay for Measure round trip shots).
    if (opts !== undefined) {
      if (typeof opts !== 'object' || opts === null) return { ok: false, error: 'Bad options.' }
      const o = opts as { realtime?: unknown; loopbackDelayFrames?: unknown }
      for (const key of Object.keys(o)) {
        if (key !== 'realtime' && key !== 'loopbackDelayFrames') return { ok: false, error: 'Bad options.' }
      }
      if (o.realtime !== undefined && typeof o.realtime !== 'boolean') return { ok: false, error: 'Bad options.' }
      if (
        o.loopbackDelayFrames !== undefined &&
        (typeof o.loopbackDelayFrames !== 'number' ||
          !Number.isInteger(o.loopbackDelayFrames) ||
          o.loopbackDelayFrames < 0 ||
          o.loopbackDelayFrames > MAX_LOOPBACK_DELAY_FRAMES)
      ) {
        return { ok: false, error: 'Bad options.' }
      }
    }
    const o = opts as { realtime?: boolean; loopbackDelayFrames?: number } | undefined
    const manual = o?.realtime !== true
    const loopbackDelayFrames = o?.loopbackDelayFrames
    if (!(await k.svc.ensureStarted())) return { ok: false, error: 'The audio engine is not available.' }
    // Close any real device first: openNullDevice refuses while a device is open.
    const ctrl = controller()
    if (!('error' in ctrl)) {
      const closed = await ctrl.c.close()
      if (!closed.ok) return { ok: false, error: closed.error }
    }
    const openReq =
      loopbackDelayFrames !== undefined
        ? ({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual, loopbackDelayFrames } as const)
        : ({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual } as const)
    for (const req of [openReq, { type: 'setNullInput', channels } as const]) {
      const r = await k.svc.request(req)
      if (!r.ok) return { ok: false, error: r.error }
    }
    debugNullRate = 48000
    // Native nullClock reports state "closed" (no AudioIODevice). Adopt a synthetic open key so
    // Measure round trip… on the test page can store a real delay/rate result (test hooks only).
    if (!('error' in ctrl)) {
      const adopted = {
        state: 'open' as const,
        backend: 'wasapi-shared' as const,
        outputId: 'null-test',
        inputId: 'null-test',
        sampleRate: 48000,
        bufferFrames: 256,
        xruns: 0,
        outputLatencyMs: null,
        inputLatencyMs: null,
        tone: false
      }
      debugNullHold = adopted
      ;(ctrl.c as unknown as { current: typeof adopted }).current = adopted
      ctrl.c.onState?.(adopted)
    }
    return { ok: true }
  })
  handle('audio:debugAdvance', async (_e: unknown, frames: unknown) => {
    if (!testHooks()) return { ok: false, error: 'Not available.' }
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error }
    if (typeof frames !== 'number' || !Number.isInteger(frames) || frames < 1 || frames > 10_000_000) return { ok: false, error: 'Bad frame count.' }
    const r = await k.svc.request({ type: 'advanceNull', frames })
    return r.ok ? { ok: true } : { ok: false, error: r.error }
  })
  handle('audio:debugUnplug', wrap((c, plugged) => (testHooks() ? c.debugUnplug(plugged) : { ok: false, error: 'Not available.' })))
  // Saved choice + what would be used now. Nothing is opened and the saved choice is never rewritten here.
  handle(
    'audio:setup',
    wrap(async (c) => {
      const saved = normalizeDevicePrefs(await readAppJson<unknown>('audiodevices').catch(() => null))
      const r = await c.resolveSaved(saved)
      if (!r.ok) return r
      const backends = await c.backends()
      return { ok: true, saved: saved ?? null, resolved: r.value, backends: backends.ok ? backends.value : [], state: await refreshUnlessHeld(c), bufferNotice: switcher?.lastNotice ?? null, roundTrips: await c.roundTrips() }
    })
  )
  // The saved choice alone, for a new music project's sample rate. Reads one file; the engine is not started and no device is listed.
  handle('audio:savedPrefs', async () => {
    if (!enabled()) return NOT_ENABLED
    return { ok: true, saved: normalizeDevicePrefs(await readAppJson<unknown>('audiodevices').catch(() => null)) ?? null }
  })
  handle('audio:savePrefs', async (_e, choice: unknown) => {
    if (!enabled()) return NOT_ENABLED
    const v = normalizeDevicePrefs(choice)
    if (!v) return { ok: false, error: 'That device choice is not valid.' }
    await writeAppJson('audiodevices', v)
    return { ok: true }
  })
  // DAW-MC2: "Processing threads" (auto | 0..15). Applied at the next device open; output is identical for every value.
  // `active` (DAW-MC2b) = worker threads the running service uses now, null when no service runs (never started for this read).
  handle('audio:engineWorkers:get', async () => {
    if (!enabled()) return NOT_ENABLED
    let active: number | null = null
    if (audioServiceStatus() === 'ready') {
      const k = musicAudioService()
      const r = 'svc' in k ? await k.svc.request({ type: 'getEngineState' }).catch(() => null) : null
      const w = r?.ok ? r.result['workers'] : undefined
      if (typeof w === 'number' && Number.isInteger(w) && w >= 0) active = w
    }
    return { ok: true, value: await loadEngineWorkers(), logicalCores: cpuCounts().logical, active }
  })
  handle('audio:engineWorkers:set', async (_e, value: unknown) => {
    if (!enabled()) return NOT_ENABLED
    const v = normalizeEngineWorkers(value)
    if (v === null) return { ok: false, error: 'Processing threads must be Auto or a whole number from 0 to 15.' }
    await writeAppJson('audioengine', { workers: v })
    return { ok: true, value: v }
  })
  handle('audio:recPreset:get', async () => {
    if (!enabled()) return NOT_ENABLED
    return { ok: true, preset: await loadRecordingPreset(presetStore) }
  })
  handle('audio:recPreset:set', async (_e, preset: unknown) => {
    if (!enabled()) return NOT_ENABLED
    const r = await saveRecordingPreset(presetStore, preset)
    if (!r.ok) return r
    void syncRecordingBuffer() // turning it off while armed restores the normal size; turning it on while armed switches
    return { ok: true, preset: r.value }
  })
  handle('audio:srcQuality:get', async () => {
    if (!enabled()) return NOT_ENABLED
    return { ok: true, quality: await loadSrcQuality() }
  })
  handle('audio:srcQuality:set', async (_e, quality: unknown) => {
    if (!enabled()) return NOT_ENABLED
    if (!isSrcQuality(quality)) return { ok: false, error: 'That conversion quality is not valid.' }
    await writeAppJson('audiosrcquality', { formatVersion: 1, quality })
    liveSrcQuality = quality
    srcQualityLoaded = true
    return { ok: true, quality }
  })
  handle('audio:sampleStream:get', async () => {
    if (!enabled()) return NOT_ENABLED
    return { ok: true, budgetMb: await loadSampleStreamMb() }
  })
  handle('audio:sampleStream:set', async (_e, budgetMb: unknown) => {
    if (!enabled()) return NOT_ENABLED
    if (!isSampleStreamBudgetMb(budgetMb)) return { ok: false, error: 'That sampler memory size is not valid.' }
    await writeAppJson('audiosamplestream', { formatVersion: 1, budgetMb })
    sampleStreamMb = budgetMb
    sampleStreamLoaded = true
    return { ok: true, budgetMb }
  })
  // User presets of the built-in effects (src/main/insertPresets.ts): this profile's folder + data key, like plugin presets.
  const owner = (e: unknown): BrowserWindow | null => BrowserWindow.fromWebContents((e as IpcMainInvokeEvent).sender)
  const presetFilters = [{ name: 'Effect preset', extensions: ['json'] }]
  registerInsertPresetIpc(handle, {
    enabled,
    decoy: inDecoy,
    dir: userDir,
    crypto: { encrypted: isEncrypted, key: getDataKeyHandle },
    newId: () => `u-${randomUUID()}`,
    pickImport: async (e) => {
      const win = owner(e)
      const opts = { title: 'Import an effect preset', filters: presetFilters, properties: ['openFile' as const] }
      const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
      return r.canceled ? null : (r.filePaths[0] ?? null)
    },
    pickExport: async (e, defaultPath) => {
      const win = owner(e)
      const opts = { title: 'Export the effect preset', defaultPath, filters: presetFilters }
      const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
      return r.canceled ? null : (r.filePath ?? null)
    }
  })
  handle(
    'audio:diagnostics',
    wrap(async (c, backend) => {
      const list = typeof backend === 'string' ? await c.devices(backend, false) : null
      return { ok: true, text: await c.diagnostics(process.platform === 'win32' ? 'Windows' : process.platform, list && list.ok ? list.value : null, []) }
    })
  )
}
