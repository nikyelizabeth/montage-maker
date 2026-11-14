import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { readSource } from './helpers/source'
import path from 'node:path'
import { DELIVERY, VIEW_AUDIO_INVOKE, WindowRegistry, deliveryOf, isAppUrl, type Sender } from '../src/main/windows'
import { validateTransportRequest } from '../src/shared/audioPlayback'

const DEV = 'http://localhost:5173'
const APP_FILE = 'file:///C:/Users/me/AppData/Local/Programs/Montage%20Maker/resources/app.asar/out/renderer/index.html'
const from = (id: number, over: Partial<Sender> = {}): Sender => ({ id, topFrame: true, url: APP_FILE, ...over })

function setup(): WindowRegistry<string> {
  const r = new WindowRegistry<string>()
  r.register(1, 'editor', 'editor')
  r.register(2, 'worker', 'worker')
  r.register(3, 'workspace', 'timeline')
  r.register(4, 'monitor', 'monitor')
  return r
}

test('app urls: the dev server origin, or the packaged renderer page', () => {
  assert.ok(isAppUrl(`${DEV}/index.html#text-worker`, DEV))
  assert.ok(!isAppUrl('http://localhost:5174/', DEV))
  assert.ok(!isAppUrl('https://example.com/', DEV))
  assert.ok(isAppUrl(APP_FILE))
  assert.ok(isAppUrl(`${APP_FILE}#text-worker`))
  assert.ok(!isAppUrl('file:///C:/Users/me/Downloads/index.html'))
  assert.ok(!isAppUrl('https://example.com/renderer/index.html'))
  assert.ok(!isAppUrl('not a url'))
})

test('there is one editor, and messages default to it alone', () => {
  const r = setup()
  assert.throws(() => r.register(9, 'editor', 'second'))
  assert.equal(r.editorId(), 1)
  assert.deepEqual(r.targets('editor'), ['editor'])
  assert.deepEqual(r.targets('all'), ['editor', 'timeline', 'monitor'])
  assert.equal(deliveryOf('some:new-channel'), 'editor')
  assert.equal(deliveryOf('project:flush'), 'editor')
  assert.equal(deliveryOf('jobs:changed'), 'all')
  // The hidden worker never receives broadcasts.
  assert.ok(!r.targets('all').includes('worker'))
})

test('the editor may invoke anything; views and the worker nothing yet', () => {
  const r = setup()
  assert.equal(r.refusal(from(1), 'session:set', 'invoke'), null)
  assert.equal(r.refusal(from(1), 'security:setPrimary', 'invoke'), null)
  assert.ok(r.refusal(from(2), 'library:list', 'invoke'))
  assert.ok(r.refusal(from(3), 'session:set', 'invoke'))
  assert.ok(r.refusal(from(4), 'project:save', 'invoke'))
})

test('the worker may send only its three messages', () => {
  const r = setup()
  for (const c of ['text:ready', 'text:done', 'overlay:done']) assert.equal(r.refusal(from(2), c, 'send'), null)
  assert.ok(r.refusal(from(2), 'text:openScript', 'send'))
  assert.ok(r.refusal(from(3), 'text:done', 'send'))
})

test('unknown senders, sub-frames and foreign pages are refused', () => {
  const r = setup()
  assert.ok(r.refusal(from(99), 'session:set', 'invoke'))
  assert.ok(r.refusal(from(1, { topFrame: false }), 'session:set', 'invoke'))
  assert.ok(r.refusal(from(1, { url: 'https://example.com/' }), 'session:set', 'invoke'))
  assert.ok(r.refusal(from(1, { url: '' }), 'session:set', 'invoke'))
  r.unregister(1)
  assert.ok(r.refusal(from(1), 'session:set', 'invoke'))
  assert.equal(r.editorId(), null)
})

test('everything but the editor is listed for closing', () => {
  const r = setup()
  assert.deepEqual(r.others(), ['worker', 'timeline', 'monitor'])
  assert.deepEqual(r.windows('monitor'), ['monitor'])
})

test('every channel the main process sends has a delivery entry', () => {
  const src = readSource('src/main/index.ts')
  const sent = [...src.matchAll(/broadcast\('([^']+)'/g)].map((m) => m[1])
  assert.ok(sent.length >= 10)
  for (const c of sent) assert.ok(c in DELIVERY, `${c} has no delivery entry (it would go to the editor only)`)
})

/** Main-process sources other than the guard and its pure rules (which only mention these names in comments). */
function mainSources(): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = []
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (p.endsWith('.ts')) out.push({ file: p.replace(/\\/g, '/'), text: readSource(p) })
    }
  }
  walk('src/main')
  return out.filter((f) => !f.file.endsWith('/ipcGuard.ts') && !f.file.endsWith('/windows.ts'))
}

test('only ipcGuard touches ipcMain, creates windows or sends to a window directly', () => {
  for (const { file, text } of mainSources()) {
    assert.doesNotMatch(text, /\bipcMain\b/, `${file} uses ipcMain; use guardedHandle/guardedOn`)
    assert.doesNotMatch(text, /new BrowserWindow\(/, `${file} makes a window; use createAppWindow`)
    if (file.endsWith('/pickerRole.ts')) assert.doesNotMatch(text, /preload/, 'the picker window never gets a preload')
    assert.doesNotMatch(text, /\bwin\??\.webContents\.send\(/, `${file} sends to a window; use broadcast`)
  }
  // The picker window (made in ipcGuard for the picker process): script-free, sandboxed, no preload and no IPC (it never handles a secret).
  const guard = readSource('src/main/ipcGuard.ts')
  const picker = guard.slice(guard.indexOf('export function createPickerWindow('), guard.indexOf('export function closeSplashWindow('))
  assert.match(picker, /javascript: false/)
  assert.match(picker, /sandbox: true/)
  assert.match(picker, /nodeIntegration: false/)
  assert.doesNotMatch(picker, /preload/)
  assert.doesNotMatch(picker, /registry\.register/)
})

test('web pages: only browser.ts makes WebContentsViews, and none gets a preload, node or the default session', () => {
  for (const { file, text } of mainSources()) {
    if (file.endsWith('/browser.ts')) continue
    assert.doesNotMatch(text, /new WebContentsView\(/, `${file} makes a web view; only browser.ts may (isolated session, no preload)`)
  }
  const src = readSource('src/main/browser.ts')
  const prefs = src.slice(src.indexOf('new WebContentsView('), src.indexOf('const tab: Tab'))
  assert.doesNotMatch(prefs, /preload:/)
  assert.match(prefs, /sandbox: true/)
  assert.match(prefs, /nodeIntegration: false/)
  assert.match(prefs, /contextIsolation: true/)
  assert.match(prefs, /session: browserSession\(isPrivateWin\(winId\)\)/)
  assert.doesNotMatch(src, /defaultSession/)
  assert.match(src, /setPermissionRequestHandler[^]*cb\(false\)/)
  assert.equal(deliveryOf('browser:state'), 'editor')
})

test('replication: views get the editor’s messages, and may only ask for a snapshot', () => {
  const r = setup()
  assert.equal(deliveryOf('replica:message'), 'views')
  assert.deepEqual(r.targets('views'), ['timeline', 'monitor'], 'the editor does not get its own publication')
  assert.equal(deliveryOf('replica:resync'), 'editor')
  assert.equal(deliveryOf('replica:views'), 'editor')
  assert.equal(r.refusal(from(3), 'replica:request', 'send'), null)
  assert.equal(r.refusal(from(4), 'replica:request', 'send'), null)
  // D3.3b: intents go view to editor only; results and mutating channels stay out of a view's reach.
  assert.equal(deliveryOf('replica:intent'), 'editor')
  assert.equal(deliveryOf('replica:result'), 'views')
  assert.equal(r.refusal(from(3), 'replica:intent', 'send'), null)
  assert.ok(r.refusal(from(2), 'replica:intent', 'send'), 'the worker cannot send intents')
  assert.ok(r.refusal(from(3), 'replica:resultTo', 'send'), 'a view cannot answer intents')
  assert.ok(r.refusal(from(3), 'session:set', 'invoke') && r.refusal(from(3), 'project:save', 'invoke'), 'mutating channels stay editor-only')
  assert.ok(r.refusal(from(3), 'replica:publish', 'send'), 'a view cannot publish')
  assert.ok(r.refusal(from(3), 'replica:snapshotTo', 'send'))
  assert.ok(r.refusal(from(2), 'replica:request', 'send'), 'nor can the worker')
  assert.equal(r.refusal(from(1), 'replica:publish', 'send'), null)
})

test('workspace channels are editor-only (D3.4)', () => {
  const r = setup()
  for (const ch of ['workspace:popOut', 'workspace:dock', 'workspace:focus', 'workspace:dockAll', 'workspace:reset', 'workspace:state', 'workspace:projectLoaded']) {
    assert.equal(r.refusal(from(1), ch, 'invoke'), null, `${ch}: editor`)
    assert.ok(r.refusal(from(3), ch, 'invoke'), `${ch}: a view may not`)
    assert.ok(r.refusal(from(2), ch, 'invoke'), `${ch}: nor the worker`)
  }
  assert.equal(deliveryOf('workspace:state'), 'editor')
})

test('shared UI state (D3.6): views read from the editor and send intents; the editor-only channels stay closed to them', () => {
  const r = setup()
  assert.equal(deliveryOf('ui:message'), 'views')
  assert.equal(deliveryOf('ui:intent'), 'editor')
  assert.equal(r.refusal(from(3), 'ui:intent', 'send'), null)
  assert.equal(r.refusal(from(3), 'ui:focusEditor', 'send'), null)
  assert.ok(r.refusal(from(4), 'ui:intent', 'send'), 'a monitor sends no intents')
  assert.ok(r.refusal(from(2), 'ui:intent', 'send'), 'nor does the worker')
  for (const ch of ['ui:publish', 'ui:snapshotTo']) assert.ok(r.refusal(from(3), ch, 'send'), `${ch}: a view cannot publish state`)
  assert.equal(r.refusal(from(1), 'ui:publish', 'send'), null)
  // What panels read and ask for is listed; project, settings, library, key and protection changes are not.
  for (const ch of ['media:thumbnail', 'media:pickFiles', 'jobs:cancel', 'perf:hardware', 'library:snapshot']) assert.equal(r.refusal(from(3), ch, 'invoke'), null, ch)
  for (const ch of ['session:set', 'project:save', 'settings:set', 'security:lock', 'library:op', 'library:protectLock', 'jobs:addRender', 'jobs:addConvert', 'scan:start', 'media:relink']) assert.ok(r.refusal(from(3), ch, 'invoke'), `${ch}: editor only`)
})

test('DAW-E2: plugin scan channels are editor-only', () => {
  const r = setup()
  for (const channel of ['plugins:list', 'plugins:scan', 'plugins:cancelScan', 'plugins:clearQuarantine', 'plugins:addFolder', 'plugins:removeFolder', 'plugins:hosting:get', 'plugins:hosting:set']) { // DAW-E6b hosting
    assert.equal(r.refusal(from(1), channel, 'invoke'), null)
    for (const id of [2, 3, 4]) assert.ok(r.refusal(from(id), channel, 'invoke'), `${channel} stays editor-only`)
  }
})

test('DAW-C10: a view may invoke audio:transport (play/stop/locate/loop only) and no other audio channel', () => {
  const r = setup()
  for (const role of [3, 4]) assert.equal(r.refusal(from(role), 'audio:transport', 'invoke'), null)
  for (const ch of ['audio:transportReports', 'audio:open', 'audio:close', 'audio:devices', 'audio:backends', 'audio:tone', 'audio:setup', 'audio:savePrefs', 'audio:recPreset:get', 'audio:recPreset:set', 'audio:playback:sync', 'audio:pdc:watch', 'audio:perf:watch', 'audio:playback:import', 'audio:playback:peaks', 'audio:render:start', 'audio:derive:instrumentBounce', 'audio:rec:start', 'audio:rec:stop', 'audio:rec:configure', 'audio:rec:keep', 'audio:rec:discard', 'audio:measure', 'audio:diagnostics'])
    for (const id of [2, 3, 4]) assert.ok(r.refusal(from(id), ch, 'invoke'), `${ch} from ${id}`)
  assert.equal(r.refusal(from(1), 'audio:open', 'invoke'), null, 'the editor keeps everything')
  for (const channel of ['audio:midi:devices', 'audio:midi:setup', 'audio:midi:selectInputs', 'audio:midi:disconnectInputs', 'audio:midi:inputState', 'audio:midi:debugInput', 'audio:midi:screenNote', 'audio:midi:selectOutputs', 'audio:midi:disconnectOutputs', 'audio:midi:outputState']) {
    assert.equal(r.refusal(from(1), channel, 'invoke'), null)
    for (const id of [2, 3, 4]) assert.ok(r.refusal(from(id), channel, 'invoke'), `${channel} stays editor-only`)
  }
  // The channel's validator is what limits the actions: nothing but these four passes.
  assert.deepEqual(VIEW_AUDIO_INVOKE, ['audio:transport'])
  for (const a of ['play', 'stop']) assert.ok(validateTransportRequest({ action: a }).ok)
  assert.ok(validateTransportRequest({ action: 'locate', position: 5 }).ok)
  assert.ok(validateTransportRequest({ action: 'loop', start: 1, end: 9, enabled: true }).ok)
  for (const bad of [{ action: 'record' }, { action: 'setTempo' }, { action: 'play', atSample: 4 }, { action: 'locate', position: -1 }, { action: 'loop', start: 9, end: 1, enabled: true }, 'play', null])
    assert.equal(validateTransportRequest(bad).ok, false)
})

test('DAW-CARRY-5b: only an Arrangement pop-out (by main\'s registry) may invoke audio:playback:peaks; fails closed', () => {
  const r = setup()
  r.register(5, 'player', 'player')
  r.register(6, 'workspace', 'arrangement')
  r.register(7, 'workspace', 'extra browser')
  // No resolver yet: refused for every view.
  assert.ok(r.refusal(from(6), 'audio:playback:peaks', 'invoke'))
  const panels = new Map<number, string>([[3, 'timeline'], [4, 'arrangement'], [5, 'arrangement'], [6, 'arrangement'], [7, 'browser']])
  const asked: number[] = []
  r.setPanelResolver((id) => { asked.push(id); return panels.get(id) ?? null })
  assert.equal(r.refusal(from(6), 'audio:playback:peaks', 'invoke'), null)
  assert.ok(r.refusal(from(3), 'audio:playback:peaks', 'invoke'), 'timeline window')
  assert.ok(r.refusal(from(7), 'audio:playback:peaks', 'invoke'), 'extra Browser window')
  assert.ok(r.refusal(from(4), 'audio:playback:peaks', 'invoke'), 'monitor never, whatever the resolver says')
  assert.ok(r.refusal(from(5), 'audio:playback:peaks', 'invoke'), 'player never')
  assert.ok(r.refusal(from(2), 'audio:playback:peaks', 'invoke'), 'worker never')
  assert.ok(r.refusal(from(6, { topFrame: false }), 'audio:playback:peaks', 'invoke'), 'sub-frame refused before the panel lookup')
  assert.ok(r.refusal(from(6, { url: 'https://example.com/' }), 'audio:playback:peaks', 'invoke'), 'foreign page refused')
  // The arrangement window gets nothing else editor-only from it.
  for (const ch of ['audio:playback:import', 'audio:playback:sync', 'audio:rec:start', 'library:list']) assert.ok(r.refusal(from(6), ch, 'invoke'), ch)
  // A window that closed (resolver says null) is refused on its next call.
  panels.delete(6)
  assert.ok(r.refusal(from(6), 'audio:playback:peaks', 'invoke'))
  // The resolver is asked only for vetted workspace senders on a panel-scoped channel.
  assert.ok(asked.every((id) => id === 3 || id === 6 || id === 7), `asked ${asked.join(',')}`)
  asked.length = 0
  r.refusal(from(6), 'audio:transport', 'invoke')
  r.refusal(from(6), 'replica:intent', 'send')
  assert.deepEqual(asked, [])
})

test('DAW-CARRY-5b: peaks stay refused in a decoy session (not on the decoy allowlist)', () => {
  const src = readSource('src/main/decoy.ts')
  assert.ok(!src.includes('audio:playback:peaks'))
})

test('DAW-C10: transport and engine state reach the editor and views, never the player, worker or rec/meters', () => {
  const r = setup()
  r.register(5, 'player', 'player')
  for (const ch of ['audio:transportState', 'audio:state']) assert.deepEqual(r.targets(deliveryOf(ch)), ['editor', 'timeline', 'monitor'], ch)
  for (const ch of ['audio:meters', 'audio:rec:status', 'audio:rec:notice', 'audio:instrument:notice']) assert.deepEqual(r.targets(deliveryOf(ch)), ['editor'], ch)
})

test('pictureOutput: shared transport + all theme/lock; closeViews destroys the role', () => {
  const r = setup()
  r.register(8, 'pictureOutput', 'picture')
  assert.deepEqual(r.targets(deliveryOf('audio:transportState')), ['editor', 'timeline', 'monitor', 'picture'])
  assert.ok(r.targets(deliveryOf('appearance:changed')).includes('picture'))
  assert.ok(!r.targets(deliveryOf('audio:transportState')).includes('player'))
  const src = readSource('src/main/ipcGuard.ts')
  assert.ok(/pictureOutput/.test(src), 'closeViews must destroy pictureOutput on lock')
})
