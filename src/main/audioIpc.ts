/**
 * IPC for Audio Device Setup (task DAW-B2). Editor window only (default delivery); refused unless the `musicStudio` flag or the
 * test hooks are on, so a video-only install never starts the audio service or lists a device. Replies are `{ ok, ... }`.
 */
import { app } from 'electron'
import fs from 'node:fs'
import { normalizeDevicePrefs } from '../shared/audioDevices'
import { FLAGS } from '../shared/startup'
import { testHooksOn } from '../shared/testHooks'
import { DeviceController } from './audioDevices'
import { RecordingSession } from './audioRecording'
import { devServiceBinaryPath, getAudioService, nativeServiceOptions, serviceBinaryPath, type AudioService } from './audioService'
import { broadcast } from './ipcGuard'
import { readAppJson, writeAppJson } from './storage'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const testHooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const enabled = (): boolean => FLAGS.musicStudio || testHooks()
const NOT_ENABLED = { ok: false, error: 'Music Studio is not enabled in this build.' }

let ctlFor: AudioService | null = null
let ctl: DeviceController | null = null

/** The app's one audio service, created on first use. Music workspaces only: refused (no process started) unless the flag or test hooks are on. */
export function musicAudioService(): { svc: AudioService } | { error: string } {
  if (!enabled()) return { error: NOT_ENABLED.error }
  const opts = nativeServiceOptions([devServiceBinaryPath(app.getAppPath()), serviceBinaryPath(process.resourcesPath)], fs.existsSync)
  if (!opts) return { error: 'The audio engine is not installed in this build.' }
  const svc = getAudioService(() => ({
    ...opts,
    args: [...(opts.args ?? []), ...(testHooks() ? ['--test-hooks'] : [])],
    // Test-only spawn counter (journey 2 asserts it stays 0): one line per spawn appended to MM_TEST_SPAWN_LOG.
    ...(testHooks() && process.env['MM_TEST_SPAWN_LOG'] ? { onSpawn: () => fs.appendFileSync(process.env['MM_TEST_SPAWN_LOG']!, 'spawn\n') } : {}),
    onEvent: (e) => {
      if (e.name === 'deviceState') {
        ctl?.handleEvent('deviceState', e.data)
        broadcast('audio:state', ctl?.state)
      } else if (e.name === 'meters') {
        const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0)
        broadcast('audio:meters', { outputPeak: n(e.data['outputPeak']), inputPeak: n(e.data['inputPeak']) })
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
  }
  return { c: ctl }
}

let recFor: AudioService | null = null
let rec: RecordingSession | null = null

/**
 * Recording (DAW-C2b). Available only with the test hooks until the crash-safe capture sink (DAW-C5) exists: nothing a user can
 * reach records, and the renderer is told `available: false` so it shows no record controls.
 */
function recording(): { r: RecordingSession } | { error: string } {
  const k = musicAudioService()
  if ('error' in k) return k
  if (k.svc !== recFor || !rec) {
    recFor = k.svc
    rec = new RecordingSession(k.svc, { available: testHooks })
    rec.onStatus((s) => broadcast('audio:rec:status', s))
  }
  return { r: rec }
}

function registerRecordingIpc(handle: Handle): void {
  const wrap = (fn: (r: RecordingSession, ...a: unknown[]) => Promise<unknown> | unknown) => async (_e: unknown, ...a: unknown[]): Promise<unknown> => {
    const k = recording()
    if ('error' in k) return { ok: false, error: k.error }
    return fn(k.r, ...a)
  }
  const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
  // Whether the record controls may be shown. Does not start the engine.
  handle('audio:rec:available', () => ({ ok: true, available: enabled() && testHooks() }))
  handle('audio:rec:configure', wrap((r, tracks) => r.configure(tracks)))
  handle('audio:rec:track', wrap((r, track, change) => {
    const c = obj(change)
    return r.setTrack(track, { armed: c['armed'] as boolean | undefined, gain: c['gain'] as number | undefined, monitor: c['monitor'] as 'off' | 'software' | undefined })
  }))
  handle('audio:rec:start', wrap((r) => r.start()))
  handle('audio:rec:stop', wrap((r) => r.stop()))
  handle('audio:rec:status', wrap((r) => r.status()))
}

export function registerAudioIpc(handle: Handle): void {
  registerRecordingIpc(handle)
  const wrap = (fn: (c: DeviceController, ...a: unknown[]) => Promise<unknown> | unknown) => async (_e: unknown, ...a: unknown[]): Promise<unknown> => {
    const k = controller()
    if ('error' in k) return { ok: false, error: k.error }
    return fn(k.c, ...a)
  }
  handle('audio:backends', wrap((c) => c.backends(true)))
  handle('audio:devices', wrap((c, backend, refresh) => c.devices(backend, refresh === true)))
  handle('audio:open', wrap((c, choice) => c.open(choice)))
  handle('audio:close', wrap((c) => c.close()))
  handle('audio:tone', wrap((c, on) => c.tone(on)))
  handle('audio:debugUnplug', wrap((c, plugged) => (testHooks() ? c.debugUnplug(plugged) : { ok: false, error: 'Not available.' })))
  // Saved choice + what would be used now. Nothing is opened and the saved choice is never rewritten here.
  handle(
    'audio:setup',
    wrap(async (c) => {
      const saved = normalizeDevicePrefs(await readAppJson<unknown>('audiodevices').catch(() => null))
      const r = await c.resolveSaved(saved)
      if (!r.ok) return r
      const backends = await c.backends()
      return { ok: true, saved: saved ?? null, resolved: r.value, backends: backends.ok ? backends.value : [], state: await c.refreshState() }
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
  handle(
    'audio:diagnostics',
    wrap(async (c, backend) => {
      const list = typeof backend === 'string' ? await c.devices(backend, false) : null
      return { ok: true, text: await c.diagnostics(process.platform === 'win32' ? 'Windows' : process.platform, list && list.ok ? list.value : null, []) }
    })
  )
}
