// DAW-E5 plugin editor windows: keys, registry, saved layout per project, placement/monitor recovery, titles, broker
// lock/save rules, and the view allowlists (design section 15).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  EDITOR_CAPS,
  EditorWindows,
  editorKey,
  editorTitle,
  parseEditorKey,
  parseEditorLayout,
  restorableEditors,
  serializeEditorLayout,
  withProjectEditors,
  type SavedEditor
} from '../src/shared/plugins/editorWindows'
import { PluginEditorBroker, UNAVAILABLE_SURFACE, createEditorController, firstEditorPlacement, type EditorRelay, type EditorSession, type EditorSurface } from '../src/main/pluginEditors'
import { PLAYER_INVOKE, VIEW_INVOKE, VIEW_PANEL_INVOKE, mayInvoke } from '../src/main/windows'
import { parseLayout, type Area, type Rect } from '../src/shared/workspace'

const A1: Area = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }
const A2: Area = { id: 2, workArea: { x: 1920, y: 0, width: 1920, height: 1040 } }
const K = editorKey({ kind: 'track', trackId: 'trk1' }, 'slot1')!
const KM = editorKey({ kind: 'master' }, 'm1')!

test('keys: build and parse; bad ids refused', () => {
  assert.equal(K, 'pluginEditor:t.trk1:slot1')
  assert.deepEqual(parseEditorKey(K), { chain: { kind: 'track', trackId: 'trk1' }, slotId: 'slot1' })
  assert.deepEqual(parseEditorKey(KM), { chain: { kind: 'master' }, slotId: 'm1' })
  assert.equal(editorKey({ kind: 'track', trackId: '../x' }, 's'), null)
  assert.equal(editorKey({ kind: 'master' }, 'a:b'), null)
  for (const bad of ['pluginEditor:t.a', 'mixer:t.a:b', 'pluginEditor:x.a:b', 'pluginEditor:t.a:b:c', 'pluginEditor:t.:b', 7, null]) assert.equal(parseEditorKey(bad), null, String(bad))
})

test('registry: open is idempotent per key, park keeps it, close removes it, capped', () => {
  const w = new EditorWindows()
  const e = w.open(K, { x: 100, y: 100, width: 500, height: 300 }, 1, [A1])!
  assert.equal(e.state, 'detached')
  w.park(K)
  assert.equal(w.get(K)!.state, 'parked')
  const again = w.open(K, { x: 900, y: 900, width: 10, height: 10 }, 1, [A1])!
  assert.deepEqual(again.bounds, { x: 100, y: 100, width: 500, height: 300 }, 'reopen keeps its own place')
  assert.equal(again.state, 'detached')
  assert.equal(w.size, 1)
  assert.equal(w.close(K), true)
  assert.equal(w.size, 0)
  for (let i = 0; i < EDITOR_CAPS.perProject; i++) assert.ok(w.open(editorKey({ kind: 'master' }, `s${i}`)!, { x: 0, y: 0, width: 400, height: 300 }, 1, [A1]))
  assert.equal(w.open(KM, { x: 0, y: 0, width: 400, height: 300 }, 1, [A1]), null)
  assert.equal(w.open('mixer', { x: 0, y: 0, width: 400, height: 300 }, 1, [A1]), null)
})

test('monitor recovery: an editor on an unplugged monitor comes back on screen (parked too)', () => {
  const w = new EditorWindows()
  w.open(K, { x: 2200, y: 100, width: 600, height: 400 }, 2, [A1, A2])
  w.open(KM, { x: 2500, y: 200, width: 600, height: 400 }, 2, [A1, A2])
  w.park(KM)
  const moved = w.refit([A1])
  assert.deepEqual(moved.sort(), [K, KM].sort())
  for (const e of w.snapshot()) {
    assert.ok(e.bounds.x >= 0 && e.bounds.x + e.bounds.width <= 1920, `${e.key} inside`)
    assert.ok(e.bounds.y >= 0 && e.bounds.y + e.bounds.height <= 1040)
  }
})

test('host-reported rects are untrusted: non-finite ignored, off-screen clamped', () => {
  const w = new EditorWindows()
  w.open(K, { x: 10, y: 10, width: 400, height: 300 }, 1, [A1])
  assert.equal(w.hostMoved(K, { x: NaN, y: 0, width: 1, height: 1 }, 1, [A1]), false)
  assert.equal(w.hostMoved(K, { x: 1e9, y: 0, width: 400, height: 300 }, 1, [A1]), false)
  assert.equal(w.hostMoved(K, { x: 0, y: 0, width: -5, height: 300 }, 1, [A1]), false)
  assert.equal(w.hostMoved('pluginEditor:t.zzz:q', { x: 0, y: 0, width: 400, height: 300 }, 1, [A1]), false)
  assert.equal(w.hostMoved(K, { x: 50000, y: 50000, width: 99999, height: 300 }, 1, [A1]), true)
  const b = w.get(K)!.bounds
  assert.ok(b.x + b.width <= 1920 && b.y + b.height <= 1040)
})

test('saved layout: per project, round trip, unknown/bad dropped, caps', () => {
  const ed = (key: string, x = 10): SavedEditor => ({ key, state: 'detached', bounds: { x, y: 20, width: 500, height: 300 }, displayId: 1 })
  let L = withProjectEditors(new Map(), 'projA', [ed(K), { ...ed(KM), state: 'parked' }])
  L = withProjectEditors(L, 'projB', [ed(K, 99)])
  const back = parseEditorLayout(serializeEditorLayout(L))
  assert.deepEqual(back, L)
  assert.equal(back.get('projA')![1]!.state, 'parked')
  assert.equal(back.get('projB')![0]!.bounds.x, 99, 'same slot id in another project stays separate')
  const messy = JSON.stringify({ version: 1, extra: 1, projects: { '../p': [ed(K)], projC: [ed('mixer'), ed(K), ed(K), { ...ed(KM), bounds: { x: 'a' } }, { ...ed(KM), state: 'open' }, { ...ed(KM), name: 'Secret song' }] } })
  const m = parseEditorLayout(messy)
  assert.deepEqual([...m.keys()], ['projC'])
  assert.deepEqual(m.get('projC')!.map((e) => e.key), [K, KM])
  assert.ok(!serializeEditorLayout(m).includes('Secret'), 'unknown fields are not carried')
  assert.equal(parseEditorLayout(JSON.stringify({ version: 2, projects: {} })).size, 0)
  assert.equal(parseEditorLayout('{bad').size, 0)
  assert.equal(parseEditorLayout(null).size, 0)
  let many = new Map() as ReturnType<typeof parseEditorLayout>
  for (let i = 0; i < EDITOR_CAPS.projects + 3; i++) many = withProjectEditors(many, `p${i}`, [ed(K)])
  assert.equal(many.size, EDITOR_CAPS.projects)
  assert.ok(!many.has('p0') && many.has(`p${EDITOR_CAPS.projects + 2}`), 'oldest project dropped')
})

test('windows.json never accepts a pluginEditor entry', () => {
  assert.deepEqual(parseLayout(JSON.stringify({ version: 1, windows: [{ panel: 'pluginEditor', bounds: { x: 0, y: 0, width: 400, height: 300 }, maximized: false, displayId: 1 }] })), [])
})

test('restore: only hostable slots, bounds fitted to current displays with the saved display preferred', () => {
  const saved: SavedEditor[] = [
    { key: K, state: 'detached', bounds: { x: 2300, y: 50, width: 600, height: 400 }, displayId: 2 },
    { key: KM, state: 'parked', bounds: { x: 100, y: 50, width: 600, height: 400 }, displayId: 1 }
  ]
  const r = restorableEditors(saved, (c) => c.kind === 'track', [A1])
  assert.equal(r.length, 1)
  assert.ok(r[0]!.bounds.x + r[0]!.bounds.width <= 1920)
  const both = restorableEditors(saved, () => true, [A1, A2])
  assert.deepEqual(both[0]!.bounds, saved[0]!.bounds, 'monitor still there: unchanged')
})

test('titles: names only for a known-unprotected, unlocked, non-decoy project; cleaned and capped', () => {
  const base = { pluginName: 'Comp‮ X', trackName: 'Vox\u0007', protectedProject: false as boolean | null, decoy: false, locked: false }
  assert.equal(editorTitle(base), 'Comp X - Vox')
  assert.equal(editorTitle({ ...base, protectedProject: true }), 'Plugin editor')
  assert.equal(editorTitle({ ...base, protectedProject: null }), 'Plugin editor')
  assert.equal(editorTitle({ ...base, decoy: true }), 'Plugin editor')
  assert.equal(editorTitle({ ...base, locked: true }), 'Plugin editor')
  assert.equal(editorTitle({ ...base, pluginName: 'x'.repeat(300) }).length, EDITOR_CAPS.titleChars)
})

function rig(session: Partial<EditorSession> = {}, surface?: Partial<EditorSurface>) {
  const calls: string[] = []
  let file: string | null = null
  const s: EditorSession = { decoy: false, locked: false, projectId: 'projA', protectedProject: false, ...session }
  const surf: EditorSurface = {
    show: (k) => (calls.push(`show ${k}`), { ok: true }),
    move: (k) => void calls.push(`move ${k}`),
    hide: (k) => void calls.push(`hide ${k}`),
    close: (k) => void calls.push(`close ${k}`),
    ...surface
  }
  let areas: Area[] = [A1, A2]
  const broker = new PluginEditorBroker({ surface: surf, session: () => s, areas: () => areas, readFile: async () => file, writeFile: async (t) => void (file = t) })
  return { broker, calls, s, file: () => file, setFile: (t: string | null) => (file = t), setAreas: (a: Area[]) => (areas = a) }
}
const names = { pluginName: 'Comp', trackName: 'Vox' }

test('broker: open/park/close go to the surface only; refused when locked or no project', () => {
  const r = rig()
  assert.equal(r.broker.show(K, names, { x: 2200, y: 10, width: 500, height: 300 }, 2).ok, true)
  assert.equal(r.broker.park(K), true)
  assert.equal(r.broker.close(K), true)
  assert.deepEqual(r.calls, [`show ${K}`, `hide ${K}`, `close ${K}`])
  r.s.locked = true
  assert.deepEqual(r.broker.show(K, names), { ok: false, reason: 'locked' })
  assert.deepEqual(r.broker.list(), [])
  r.s.locked = false
  r.s.projectId = null
  assert.deepEqual(r.broker.show(K, names), { ok: false, reason: 'no-project' })
})

test('broker: the unavailable surface refuses truthfully and keeps nothing open', () => {
  const r = rig({}, UNAVAILABLE_SURFACE)
  assert.deepEqual(r.broker.show(K, names), { ok: false, reason: 'host-has-no-editor' })
  assert.deepEqual(r.broker.list(), [])
})

test('broker: save before closeAll persists detached; closeAll writes nothing and closes every window', async () => {
  const r = rig()
  r.broker.show(K, names, { x: 2200, y: 10, width: 500, height: 300 }, 2)
  r.broker.show(KM, names, { x: 10, y: 10, width: 500, height: 300 }, 1)
  r.broker.park(KM)
  assert.equal(await r.broker.save(), true)
  const before = r.file()
  assert.deepEqual(r.broker.closeAll().sort(), [K, KM].sort())
  assert.equal(r.file(), before, 'closeAll does not write')
  assert.ok(r.calls.includes(`close ${K}`) && r.calls.includes(`close ${KM}`))
  const saved = parseEditorLayout(before).get('projA')!
  assert.equal(saved.find((e) => e.key === K)!.state, 'detached')
  assert.equal(saved.find((e) => e.key === KM)!.state, 'parked')
})

test('broker: no writes or restores in decoy, locked, protected or unknown-protection sessions', async () => {
  for (const s of [{ decoy: true }, { locked: true }, { protectedProject: true }, { protectedProject: null }] as Partial<EditorSession>[]) {
    const r = rig(s)
    r.setFile(serializeEditorLayout(withProjectEditors(new Map(), 'projA', [{ key: K, state: 'detached', bounds: { x: 0, y: 0, width: 400, height: 300 }, displayId: 1 }])))
    const before = r.file()
    assert.equal(await r.broker.save(), false, JSON.stringify(s))
    assert.equal(r.file(), before)
    assert.deepEqual(await r.broker.restore(() => true, () => names), [])
    assert.equal(r.calls.length, 0)
  }
})

test('broker: relaunch restores this project only, on screen after a monitor was unplugged', async () => {
  const a = rig()
  a.broker.show(K, names, { x: 2300, y: 100, width: 600, height: 400 }, 2)
  a.broker.show(KM, names, { x: 50, y: 50, width: 400, height: 300 }, 1)
  a.broker.park(KM)
  await a.broker.save()
  const b = rig({ projectId: 'projB' })
  b.setFile(a.file())
  assert.deepEqual(await b.broker.restore(() => true, () => names), [], 'another project gets nothing')
  const c = rig()
  c.setFile(a.file())
  c.setAreas([A1])
  assert.deepEqual(await c.broker.restore(() => true, () => names), [K])
  const list = c.broker.list()
  assert.equal(list.length, 2)
  assert.equal(list.find((e) => e.key === KM)!.state, 'parked')
  const k = list.find((e) => e.key === K)!
  assert.ok(k.bounds.x + k.bounds.width <= 1920, 'back on the remaining monitor')
})

test('broker: display change moves shown editors; removed slots close their editors', () => {
  const r = rig()
  r.broker.show(K, names, { x: 2300, y: 100, width: 600, height: 400 }, 2)
  r.setAreas([A1])
  assert.deepEqual(r.broker.displaysChanged(), [K])
  assert.ok(r.calls.includes(`move ${K}`))
  assert.deepEqual(r.broker.slotsChanged(() => false), [K])
  assert.ok(r.calls.includes(`close ${K}`))
  assert.equal(r.broker.list().length, 0)
})

test('FIX-DAW-E5a M1: a new editor opens on the app window display near the app; new ones cascade inside the workArea; saved place wins', () => {
  const calls: string[] = []
  const surf: EditorSurface = { show: (k) => (calls.push(`show ${k}`), { ok: true }), move: () => {}, hide: () => {}, close: () => {} }
  const s: EditorSession = { decoy: false, locked: false, projectId: 'projA', protectedProject: false }
  let anchor: Rect | null = { x: 2100, y: 60, width: 1500, height: 900 } // app window on the second display
  const broker = new PluginEditorBroker({ surface: surf, session: () => s, areas: () => [A1, A2], anchor: () => anchor, readFile: async () => null, writeFile: async () => {} })
  const a = broker.show(K, names)
  assert.ok(a.ok)
  if (!a.ok) return
  // (a) second display, at the app window's content top-left + 80,80
  assert.deepEqual({ x: a.editor.bounds.x, y: a.editor.bounds.y, d: a.editor.displayId }, { x: 2180, y: 140, d: 2 })
  // (b) the next new editor cascades +32,+32 and stays inside the workArea
  const b = broker.show(KM, names)
  assert.ok(b.ok)
  if (!b.ok) return
  assert.deepEqual({ x: b.editor.bounds.x, y: b.editor.bounds.y, d: b.editor.displayId }, { x: 2212, y: 172, d: 2 })
  // showing an already open editor again keeps its place (no cascade step)
  broker.park(K)
  const again = broker.show(K, names)
  assert.ok(again.ok && again.editor.bounds.x === 2180 && again.editor.bounds.y === 140)
  // the cascade wraps back before it would leave the workArea
  let prev = { bounds: b.ok ? b.editor.bounds : a.editor.bounds, displayId: 2 as number | null }
  for (let i = 0; i < 40; i++) {
    const p = firstEditorPlacement(anchor, [A1, A2], prev)
    const w = A2.workArea
    assert.ok(p.displayId === 2 && p.bounds.x >= w.x && p.bounds.y >= w.y && p.bounds.x + p.bounds.width <= w.x + w.width && p.bounds.y + p.bounds.height <= w.y + w.height, `step ${i} inside`)
    prev = p
  }
  // an app window near the bottom-right corner: start place clamped into the workArea, cascade still differs
  anchor = { x: 3600, y: 900, width: 300, height: 120 }
  const c1 = firstEditorPlacement(anchor, [A1, A2], null)
  assert.deepEqual(c1.bounds, { x: 3840 - 640, y: 1040 - 420, width: 640, height: 420 })
  const c2 = firstEditorPlacement(anchor, [A1, A2], c1)
  assert.notDeepEqual(c2.bounds, c1.bounds)
  // no anchor (window minimized): first display + 80,80
  assert.deepEqual(firstEditorPlacement(null, [A1, A2], null), { bounds: { x: 80, y: 80, width: 640, height: 420 }, displayId: 1 })
  // (c) a saved place still wins over the anchor
  const KX = editorKey({ kind: 'track', trackId: 'trk9' }, 'slot9')!
  const saved = broker.show(KX, names, { x: 300, y: 200, width: 500, height: 300 }, 1)
  assert.ok(saved.ok && saved.editor.bounds.x === 300 && saved.editor.bounds.y === 200 && saved.editor.displayId === 1)
})

test('IPC: no plugin:editor channel is reachable from a view, monitor or player window', () => {
  const chans = ['plugin:editor:open', 'plugin:editor:park', 'plugin:editor:close', 'plugin:editor:list', 'plugin:editor:project']
  for (const c of chans) {
    assert.ok(!VIEW_INVOKE.has(c) && !PLAYER_INVOKE.has(c) && !Object.hasOwn(VIEW_PANEL_INVOKE, c), c)
    for (const role of ['workspace', 'monitor', 'player', 'worker', undefined] as const) assert.equal(mayInvoke(role, c, 'pluginEditor'), false, `${role} ${c}`)
  }
  for (const c of [...VIEW_INVOKE, ...PLAYER_INVOKE, ...Object.keys(VIEW_PANEL_INVOKE)]) assert.ok(!c.startsWith('plugin:'), `no plugin channel in a view allowlist: ${c}`)
})

// ---- DAW-E5a: controller (IPC rules, relay surface, host events, project switch, restore) ----------------------------------
type Sent = { chain: string; slotId: string; msg: Record<string, unknown> }
function ctl(o: { music?: boolean; hosts?: boolean; session?: Partial<EditorSession>; file?: string | null } = {}) {
  const sent: Sent[] = []
  const told: { list: SavedEditor[]; notice: unknown }[] = []
  let file: string | null = o.file ?? null
  const writes: string[] = []
  const session: EditorSession = { decoy: false, locked: false, projectId: 'p1', protectedProject: false, ...o.session }
  const relay: EditorRelay = {
    hosts: () => o.hosts !== false,
    pluginName: () => 'Mirage Stub Gain',
    editor: async (chain, slotId, msg) => { sent.push({ chain, slotId, msg }); return true }
  }
  const c = createEditorController({
    relay: () => relay,
    px: { toPhysical: (r) => ({ x: r.x * 2, y: r.y * 2, width: r.width * 2, height: r.height * 2 }), toDip: (r) => ({ x: r.x / 2, y: r.y / 2, width: r.width / 2, height: r.height / 2 }), displayOf: () => 1 },
    session: () => session,
    areas: () => [A1],
    readFile: async () => file,
    writeFile: async (t) => { writes.push(t); file = t },
    musicStudio: () => o.music !== false,
    changed: (list, notice) => told.push({ list, notice })
  })
  return { c, sent, told, writes, session, file: () => file }
}

test('DAW-E5a controller: IPC rules (Music Studio, key, not running) and the show request sent in physical pixels', () => {
  assert.deepEqual(ctl({ music: false }).c.open(K), { ok: false, reason: 'music-studio-off' })
  const r = ctl()
  for (const bad of ['pluginEditor:t.a', 'x'.repeat(300), 5, null, '../etc']) assert.deepEqual(r.c.open(bad), { ok: false, reason: 'bad-key' })
  assert.deepEqual(ctl({ hosts: false }).c.open(K), { ok: false, reason: 'not-running' })
  assert.deepEqual(r.c.open(K), { ok: true })
  assert.equal(r.sent.length, 1)
  const s = r.sent[0]!
  assert.equal(s.chain, 'trk1')
  assert.equal(s.slotId, 'slot1')
  assert.equal(s.msg['op'], 'show')
  assert.equal(s.msg['activate'], true)
  const e = r.c.list()[0]!
  assert.equal(s.msg['x'], e.bounds.x * 2, 'DIP -> physical')
  assert.equal(s.msg['w'], e.bounds.width * 2)
  assert.ok(String(s.msg['title']).startsWith('Mirage Stub Gain'), 'title from the relay plugin name (known unprotected project)')
  // master chain maps to "@master"
  r.c.open(KM)
  assert.equal(r.sent[1]!.chain, '@master')
  // park / close go to the relay; list empty without Music Studio
  assert.deepEqual(r.c.park(K), { ok: true })
  assert.equal(r.sent[2]!.msg['op'], 'hide')
  assert.deepEqual(r.c.close(K), { ok: true })
  assert.equal(r.sent[3]!.msg['op'], 'close')
  assert.deepEqual(r.c.close(K), { ok: false, reason: 'not-open' })
  assert.equal(ctl({ music: false }).c.list().length, 0)
})

test('DAW-E5a controller: a protected or not-yet-known project gets the generic title', () => {
  for (const p of [true, null]) {
    const r = ctl({ session: { protectedProject: p } })
    r.c.open(K)
    assert.equal(r.sent[0]!.msg['title'], 'Plugin editor', String(p))
  }
})

test('DAW-E5a controller: host events (untrusted, physical) update the list in DIP; user close parks; no-editor notice', () => {
  const r = ctl()
  r.c.open(K)
  r.c.hooks.event('trk1', 'slot1', { kind: 'bounds', state: 'shown', x: 400, y: 300, w: 1000, h: 600 })
  const e = r.c.list()[0]!
  assert.deepEqual({ x: e.bounds.x, y: e.bounds.y, w: e.bounds.width, h: e.bounds.height }, { x: 200, y: 150, w: 500, h: 300 })
  r.c.hooks.event('trk1', 'slot1', { kind: 'closed', state: 'closed', reason: 'command' })
  assert.equal(r.c.list()[0]!.state, 'detached', 'our own close is not a park')
  r.c.hooks.event('trk1', 'slot1', { kind: 'closed', state: 'closed', reason: 'user' })
  assert.equal(r.c.list()[0]!.state, 'parked', 'the window close button parks the editor (plugin keeps running)')
  r.c.open(K)
  r.c.hooks.event('trk1', 'slot1', { kind: 'unavailable', state: 'unavailable', reason: 'no-editor' })
  assert.equal(r.c.list()[0]!.state, 'parked')
  assert.deepEqual(r.told.at(-1)!.notice, { key: K, message: 'This plugin has no editor window.' })
  // events for keys that are not open, or with bad ids, change nothing
  r.c.hooks.event('other', 'x', { kind: 'closed', state: 'closed', reason: 'user' })
  r.c.hooks.event('../bad', 'x', { kind: 'closed', state: 'closed', reason: 'user' })
  assert.equal(r.c.list().length, 1)
  // host death -> host-ended parks; service lost parks everything
  r.c.open(K)
  r.c.hooks.event('trk1', 'slot1', { kind: 'closed', state: 'closed', reason: 'host-ended' })
  assert.equal(r.c.list()[0]!.state, 'parked')
  r.c.open(K)
  r.c.hooks.lost()
  assert.equal(r.c.list()[0]!.state, 'parked')
})

test('DAW-E5a controller: project switch saves BEFORE closing; lock (closeAll) writes nothing; restore on the next sync', async () => {
  const r = ctl()
  r.c.open(K)
  await r.c.leaveProject()
  assert.equal(r.writes.length, 1, 'saved once')
  assert.equal(parseEditorLayout(r.file()).get('p1')?.length, 1, 'the open editor was in the snapshot')
  assert.equal(r.sent.at(-1)!.msg['op'], 'close', 'then closed')
  assert.equal(r.c.list().length, 0)
  // lock path: closeAll never writes
  r.c.open(K)
  r.c.closeAll()
  assert.equal(r.writes.length, 1)
  // relaunch: restored on the first sync after enterProject, only slots in the section that the relay runs
  const before = r.sent.length
  r.c.enterProject()
  r.c.hooks.synced({ tracks: [{ id: 'trk1', name: 'Bass', pluginSlots: [{ id: 'slot1' }] }] })
  await new Promise((res) => setTimeout(res, 10))
  assert.equal(r.c.list().length, 1)
  assert.equal(r.sent.length, before + 1)
  assert.equal(r.sent.at(-1)!.msg['op'], 'show')
  assert.equal(r.sent.at(-1)!.msg['title'], 'Mirage Stub Gain - Bass', 'track name from the synced section (known unprotected)')
  // a sync without the slot closes its editor
  r.c.hooks.synced({ tracks: [{ id: 'trk1', pluginSlots: [] }] })
  assert.equal(r.c.list().length, 0)
  assert.equal(r.sent.at(-1)!.msg['op'], 'close')
})

test('DAW-E5a controller: restore works when the slot sync came before the project was named, and waits for a running slot', async () => {
  const tick = () => new Promise((res) => setTimeout(res, 10))
  const sec = { tracks: [{ id: 'trk1', name: 'Bass', pluginSlots: [{ id: 'slot1' }] }] }
  // save a layout for p1
  const r = ctl()
  r.c.open(K)
  await r.c.leaveProject()
  // sync first, then the window names the project: restored at once, without another sync
  r.c.hooks.synced(sec)
  r.c.enterProject()
  await tick()
  assert.equal(r.c.list().length, 1)
  assert.equal(r.sent.at(-1)!.msg['op'], 'show')
  // the slot is not running yet when the project is named: nothing restored, still pending; the next sync restores it
  let running = false
  const r2 = ctl()
  r2.c.open(K)
  await r2.c.leaveProject()
  const c2 = createEditorController({
    relay: () => ({ hosts: () => running, pluginName: () => 'Mirage Stub Gain', editor: async () => true }),
    px: { toPhysical: (x) => x, toDip: (x) => x, displayOf: () => 1 },
    session: () => ({ decoy: false, locked: false, projectId: 'p1', protectedProject: false }),
    areas: () => [A1],
    readFile: async () => r2.file(),
    writeFile: async () => undefined,
    musicStudio: () => true,
    changed: () => undefined
  })
  c2.enterProject()
  await tick()
  assert.equal(c2.list().length, 0, 'not running: nothing restored')
  running = true
  c2.hooks.synced(sec)
  await tick()
  assert.equal(c2.list().length, 1, 'restored on the sync after the slot runs')
})

test('DAW-E5a controller: shutdown save snapshots synchronously (closeViews right after cannot empty it)', async () => {
  const r = ctl()
  r.c.open(K)
  const saving = r.c.broker.save()
  r.c.closeAll() // what closeViews() -> onViewsClosed does right after shutDown's save()
  assert.equal(await saving, true)
  assert.equal(parseEditorLayout(r.file()).get('p1')?.length, 1)
})
