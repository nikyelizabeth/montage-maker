// DAW-E2 IPC for the Plugin Browser. Music Studio only: refused unless the `musicStudio` flag or test hooks are on.
// Nothing here runs at startup: the first call loads this profile's cache, and a scan starts only from the Browser's
// "Scan" action (plugins:scan). Paths never come from the renderer: folders are chosen in a main-process dialog and
// validated; quarantine is cleared by naming a file that is already in the cache. Locked profile: the guarded handler
// refuses every call, and a lock cancels a running scan before the key goes (beforeLock -> cancelPluginScan).
// Decoy session: an empty list, nothing read or written.

import { app, BrowserWindow, dialog, type IpcMainInvokeEvent } from 'electron'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { FLAGS } from '../shared/startup'
import { testHooksOn } from '../shared/testHooks'
import { normalizeWinPath } from '../shared/sandbox/policy'
import { addFolder, clearQuarantine, findEntry, pluginRows, pruneMissing, removeFolder, type PluginList, type ScanCache, type TrustedScanReply } from '../shared/plugins/scan'
import type { SlotPlanContext } from '../shared/plugins/slotPlan'
import { presetSaveAllowed, presetsFor, savePreset, type PluginPreset } from '../shared/plugins/presets'
import { randomUUID } from 'node:crypto'
import { loadPresets, savePresets } from './pluginPresets'
import { broadcast, sendTo } from './ipcGuard'
import { keyring } from './keyring'
import { libraryDir } from './library/service'
import { isGuestRole } from './profileContext'
import { getDataKeyHandle, inDecoy, isEncrypted } from './security'
import { readAppJson, userDir, writeAppJson } from './storage'
import { workRoot } from './work'
import { HostingStore } from './pluginHosting'
import { defaultHostingSettings, hostGroupFor, validHostingChange } from '../shared/plugins/hostGroups'
import { HOST_GROUP_PROTOCOL } from '../shared/plugins/pluginSlotProtocol'
import {
  SCANNER_EXE, ScannerUnavailableError, TrustedConfirmations, listPluginFiles, loadScanCache, prepareStagingRoot, runSandboxedScan,
  saveScanCache, scanPluginFiles, sha256OfFile, standardVst3Folders, sweepContainers, sweepStages, trustedScan, trustedScanRefusal,
  validateScanFolder, type CacheCrypto, type SandboxScanner, type TrustedGateState,
} from './pluginScanner'

type Handle = (channel: string, fn: (e: IpcMainInvokeEvent, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

type PluginListReply = PluginList
type Fail = { ok: false; error: string }

const enabled = (): boolean => FLAGS.musicStudio || testHooksOn(process.env, app.isPackaged)
const NOT_ENABLED: Fail = { ok: false, error: 'Music Studio is not enabled in this build.' }
const crypto: CacheCrypto = { encrypted: isEncrypted, key: getDataKeyHandle }

// DAW-E6b: plugin hosting settings of this profile (app file `pluginhosting`, encrypted with the profile). Never read or
// written in a decoy session (defaults there, like the plugin list).
export const hostingStore = new HostingStore({ read: () => readAppJson('pluginhosting'), write: (v) => (inDecoy() ? Promise.resolve() : writeAppJson('pluginhosting', v)) })
let hostingResync: (() => void) | null = null
/** audioPlaybackIpc registers its relay's re-sync: a hosting change moves running slots at once. */
export function onHostingChange(fn: () => void): void { hostingResync = fn }
/**
 * The relay's hostGroup for one slot (design section 16): undefined for a service older than protocol 19 (field not sent),
 * '' (alone) in a decoy session or before the settings are loaded.
 */
export function hostGroupForSlot(protocol: number, s: { chain: string; uid: string }): string | undefined {
  if (protocol < HOST_GROUP_PROTOCOL) return undefined
  return hostGroupFor(inDecoy() ? defaultHostingSettings() : hostingStore.peek(), s.uid, s.chain)
}
/** A running plugin crashed or hung (blamed by the service): it runs alone from now on in this profile. */
export function recordPluginFailure(uid: string, kind: 'crashed' | 'hung'): void {
  if (inDecoy()) return
  void hostingStore.failed(uid, kind).catch(() => undefined)
}

let cache: ScanCache | null = null
let cacheState: PluginListReply['cacheState'] = 'new'
let scan: { abort: AbortController; done: Promise<unknown> } | null = null
let lastScan: string | null = null

/**
 * DAW-E2b: every scan runs inside the RH-2 sandbox. The installed scanner is the (unsandboxed) launcher and the same
 * binary is copied into each Mirage-owned stage folder under userData\plugin-scan (threat model 5.2).
 */
function sandboxScanner(): SandboxScanner | null {
  const exe = SCANNER_EXE
  const candidates = [
    path.join(app.getAppPath(), 'native', 'audio-service', 'build', 'Release', exe),
    path.join(process.resourcesPath ?? '', 'audio-service', exe),
  ]
  const command = candidates.find((c) => existsSync(c))
  return command ? { launcher: { command, args: [] }, scannerExe: command, stagingRoot: path.join(app.getPath('userData'), 'plugin-scan') } : null
}

/**
 * The standard VST3 folders. Test hooks only (never a packaged app): MM_TEST_PLUGIN_FOLDERS (";"-separated) replaces
 * them, so the harness scans its stub folder instead of the machine's real plug-ins.
 */
function standardFolders(): string[] {
  const test = process.env['MM_TEST_PLUGIN_FOLDERS']
  if (test && testHooksOn(process.env, app.isPackaged)) return test.split(';').filter((p) => normalizeWinPath(p) !== null)
  return standardVst3Folders()
}

/** Mirage data, the Library, the work/staging folder: a plugin folder may neither be inside nor contain them. */
const denyRoots = (): string[] => [userDir(), libraryDir(), workRoot()].filter((p) => normalizeWinPath(p) !== null)

async function current(): Promise<ScanCache> {
  if (!cache) {
    const loaded = await loadScanCache(userDir(), crypto)
    cacheState = loaded.state
    // Never keep a locked placeholder: the next unlocked call loads the real file.
    if (loaded.state === 'locked') return loaded.cache
    cache = loaded.cache
  }
  return cache
}

async function commit(next: ScanCache): Promise<void> {
  await saveScanCache(userDir(), crypto, next)
  cache = next
  if (cacheState === 'rebuilt' || cacheState === 'new') cacheState = 'ok'
}

async function list(): Promise<PluginListReply> {
  const c = await current()
  const standard = standardFolders()
  return {
    ok: true,
    rows: pluginRows(c),
    folders: [...standard.map((p) => ({ path: p, standard: true })), ...c.folders.map((p) => ({ path: p, standard: false }))],
    scanning: scan !== null,
    cacheState,
    lastScan,
  }
}

async function runScan(e: IpcMainInvokeEvent): Promise<PluginListReply | Fail> {
  if (scan) return { ok: false, error: 'A plugin scan is already running.' }
  const sb = sandboxScanner()
  if (!sb) return { ok: false, error: 'The plugin scanner is not installed in this build.' }
  const abort = new AbortController()
  const job = (async (): Promise<PluginListReply | Fail> => {
    await prepareStagingRoot(sb.stagingRoot)
    await sweepStages(sb.stagingRoot) // copies left by a crash or a killed scan
    const start = await current()
    const folders = [...standardFolders(), ...start.folders.filter((f) => validateScanFolder(f, denyRoots()).ok)]
    const files = await listPluginFiles(folders)
    const present = new Set(files.map((f) => normalizeWinPath(f.path)).filter((p): p is string => p !== null))
    const pruned = pruneMissing(start, present).cache
    const senderId = e.sender.id
    // DAW-E2c: hashed once per pass; sandbox-refused entries from another scanner build are retried once.
    const scannerSha256 = await sha256OfFile(sb.scannerExe)
    let next: ScanCache
    try {
      next = (await scanPluginFiles(pruned, files, (file, signal) => runSandboxedScan(sb, file, { signal }), {
        signal: abort.signal,
        scannerSha256,
        onProgress: (p) => sendTo(senderId, 'plugins:progress', { done: p.done, total: p.total }),
      })).cache
    } finally {
      // Every scan container is per-scan; delete any the launchers could not (killed at a timeout or by cancel).
      await sweepContainers(sb).catch(() => {})
    }
    if (abort.signal.aborted) return { ok: false, error: 'The plugin scan was stopped.' }
    await commit(next)
    lastScan = new Date().toISOString()
    return list()
  })()
  scan = { abort, done: job.catch(() => {}) }
  broadcast('plugins:changed')
  try {
    return await job
  } catch (err) {
    if (err instanceof ScannerUnavailableError) return { ok: false, error: err.message }
    return { ok: false, error: 'The plugin scan failed. Your plugin list was kept unchanged.' }
  } finally {
    scan = null
    broadcast('plugins:changed')
  }
}

const confirmations = new TrustedConfirmations()
const trustedGate = (): TrustedGateState => ({
  protectedProfile: isEncrypted(),
  protectedUnlocked: keyring.unlockedIds().length > 0,
  decoy: inDecoy(),
  guest: isGuestRole(),
})

/**
 * DAW-E2c Trusted scan of one quarantined file (threat model 5.2.1). The scan slot is taken synchronously before any
 * await (no second scan or Trusted scan can pass the check meanwhile) and held for both phases; the gate is read on
 * every call and again right before launch inside `trustedScan`.
 */
async function runTrustedScanIpc(e: IpcMainInvokeEvent, file: unknown, nonce: unknown): Promise<TrustedScanReply> {
  if (scan) return { ok: false, error: 'Wait for the plugin scan to finish.' }
  const blocked = trustedScanRefusal(trustedGate())
  if (blocked) return { ok: false, error: blocked }
  const sb = sandboxScanner()
  if (!sb) return { ok: false, error: 'The plugin scanner is not installed in this build.' }
  const abort = new AbortController()
  let release!: () => void
  scan = { abort, done: new Promise<void>((r) => { release = r }) }
  const launching = typeof nonce === 'string' && nonce !== ''
  if (launching) broadcast('plugins:changed')
  try {
    await prepareStagingRoot(sb.stagingRoot)
    if (launching) await sweepStages(sb.stagingRoot)
    const start = await current()
    const r = await trustedScan({ sb, cache: start, file, nonce, sender: e.sender.id, gate: trustedGate, confirmations, signal: abort.signal })
    if (r.kind === 'refused') return { ok: false, error: r.error }
    if (r.kind === 'confirm') return { ok: false, error: 'Confirm the Trusted scan.', confirm: { title: r.title, body: r.body, nonce: r.nonce } }
    if (abort.signal.aborted) return { ok: false, error: 'The plugin scan was stopped.' }
    await commit(r.cache)
    return list()
  } catch (err) {
    if (err instanceof ScannerUnavailableError) return { ok: false, error: err.message }
    return { ok: false, error: 'The Trusted scan failed. Your plugin list was kept unchanged.' }
  } finally {
    scan = null
    release()
    if (launching) broadcast('plugins:changed')
  }
}

/**
 * DAW-E3a2: what the plugin slot relay needs to start hosts: this profile's scan cache and the load context. Null (no
 * plugin runs) when Music Studio is off, in a decoy session, for a guest, or while the cache is locked. Conservative
 * protection rule: any unlocked protected profile/area/project counts as a protected project (sandboxed-only) and
 * refuses Trusted plugins, the same gate as the Trusted scan.
 */
export async function pluginHostContext(): Promise<{ cache: ScanCache; ctx: SlotPlanContext } | null> {
  if (!enabled() || inDecoy() || isGuestRole()) return null
  const c = await current()
  if (cacheState === 'locked') return null
  if (!inDecoy()) await hostingStore.get() // DAW-E6b: loaded before the relay asks for host groups (never throws)
  const unlocked = keyring.unlockedIds().length > 0
  return { cache: c, ctx: { protectedProject: unlocked, protectedSessionUnlocked: isEncrypted() || unlocked, protectedProfile: isEncrypted(), denyRoots: denyRoots() } }
}

/** Called from security's beforeLock: stops the children and drops the in-memory list before the key goes. */
export function cancelPluginScan(): void {
  confirmations.clear()
  scan?.abort.abort()
  hostingStore.forget() // DAW-E6b: the next profile reads its own hosting settings
  cache = null
  cacheState = 'new'
  lastScan = null
}

export function registerPluginScanIpc(handle: Handle): void {
  const guard = <A extends unknown[]>(fn: (e: IpcMainInvokeEvent, ...a: A) => Promise<unknown>) =>
    async (e: IpcMainInvokeEvent, ...a: A): Promise<unknown> => {
      if (!enabled()) return NOT_ENABLED
      if (inDecoy()) return { ok: true, rows: [], folders: [], scanning: false, cacheState: 'new', lastScan: null } satisfies PluginListReply
      try { return await fn(e, ...a) } catch (err) { return { ok: false, error: (err as Error).message } }
    }
  handle('plugins:list', guard(async () => list()))
  handle('plugins:scan', guard(async (e) => runScan(e)))
  handle('plugins:cancelScan', guard(async () => { scan?.abort.abort(); return { ok: true } }))
  handle('plugins:scanTrusted', guard(async (e, file: unknown, nonce: unknown) => runTrustedScanIpc(e, file, nonce)))
  handle('plugins:clearQuarantine', guard(async (_e, file: unknown) => {
    if (typeof file !== 'string' || file.length > 32767) return { ok: false, error: 'Unknown plugin file.' }
    const c = await current()
    const entry = findEntry(c, file)
    if (!entry?.quarantine) return { ok: false, error: 'That plugin is not quarantined.' }
    if (scan) return { ok: false, error: 'Wait for the plugin scan to finish.' }
    await commit(clearQuarantine(c, file))
    // DAW-E6b: a plugin that was quarantined runs alone when it is used (its quarantine history isolates it)
    for (const p of entry.plugins ?? []) await hostingStore.failed(p.uid, 'quarantined').catch(() => undefined)
    return list()
  }))
  // DAW-E6b hosting modes: read / change (mode, one plugin's "Run alone", forget one plugin's crash history). Main window
  // only via the preload's plugins API (same guard as the list); the change is validated here, never trusted.
  handle('plugins:hosting:get', guard(async () => ({ ok: true, settings: inDecoy() ? defaultHostingSettings() : await hostingStore.get() })))
  handle('plugins:hosting:set', guard(async (_e, change: unknown) => {
    if (!validHostingChange(change)) return { ok: false, error: 'Bad hosting change.' }
    if (inDecoy()) return { ok: true, settings: defaultHostingSettings() }
    const settings = await hostingStore.change(change)
    hostingResync?.()
    return { ok: true, settings }
  }))
  handle('plugins:addFolder', guard(async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const pick = win ? await dialog.showOpenDialog(win, { title: 'Add a plugin folder', properties: ['openDirectory'] }) : await dialog.showOpenDialog({ title: 'Add a plugin folder', properties: ['openDirectory'] })
    if (pick.canceled || !pick.filePaths[0]) return list()
    const v = validateScanFolder(pick.filePaths[0], denyRoots())
    if (!v.ok) return { ok: false, error: v.reason }
    if (scan) return { ok: false, error: 'Wait for the plugin scan to finish.' }
    await commit(addFolder(await current(), v.folder))
    return list()
  }))
  // DAW-E4a2: per-profile plugin presets (src/main/pluginPresets.ts). Blobs are opaque (validated, never parsed). Saving
  // from a protected project needs the profile's own encryption: "protected" = the window says so OR any protected
  // domain is unlocked (main does not trust the renderer to downgrade it).
  handle('plugins:presets:list', guard(async (_e, uid: unknown) => {
    if (typeof uid !== 'string' || uid.length > 64) return { ok: false, error: 'Unknown plugin.' }
    const l = await loadPresets(userDir(), crypto)
    return { ok: true, state: l.state, presets: presetsFor(l.store, uid).map((p) => ({ id: p.id, name: p.name, savedAt: p.savedAt, pluginVersion: p.state.pluginVersion })) }
  }))
  handle('plugins:presets:get', guard(async (_e, id: unknown) => {
    if (typeof id !== 'string' || id.length > 128) return { ok: false, error: 'No such preset.' }
    const l = await loadPresets(userDir(), crypto)
    const p = l.store.presets.find((x) => x.id === id)
    return p ? { ok: true, uid: p.uid, name: p.name, state: p.state } : { ok: false, error: 'No such preset.' }
  }))
  handle('plugins:presets:save', guard(async (_e, uid: unknown, name: unknown, blob: unknown, protectedRaw: unknown) => {
    const allowed = presetSaveAllowed({ protectedProject: protectedRaw === true || keyring.unlockedIds().length > 0, profileEncrypted: isEncrypted() })
    if (!allowed.ok) return { ok: false, error: allowed.reason }
    if (typeof uid !== 'string' || uid.length > 64) return { ok: false, error: 'Unknown plugin.' }
    const l = await loadPresets(userDir(), crypto)
    if (l.state === 'locked') return { ok: false, error: 'Montage Maker is locked.' }
    const r = savePreset(l.store, { id: `p-${randomUUID()}`, uid, name: typeof name === 'string' ? name : '', state: blob as PluginPreset['state'], savedAt: new Date().toISOString() })
    if (!r.ok) return { ok: false, error: r.reason }
    await savePresets(userDir(), crypto, r.store)
    return { ok: true }
  }))
  handle('plugins:removeFolder', guard(async (_e, folder: unknown) => {
    const c = await current()
    const n = typeof folder === 'string' ? normalizeWinPath(folder) : null
    if (n === null || !c.folders.some((f) => normalizeWinPath(f) === n)) return { ok: false, error: 'That folder is not in your plugin folders.' }
    if (scan) return { ok: false, error: 'Wait for the plugin scan to finish.' }
    await commit(removeFolder(c, folder as string))
    return list()
  }))
}
