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
import { PluginEditorBroker, UNAVAILABLE_SURFACE, type EditorSession, type EditorSurface } from '../src/main/pluginEditors'
import { PLAYER_INVOKE, VIEW_INVOKE, VIEW_PANEL_INVOKE, mayInvoke } from '../src/main/windows'
import { parseLayout, type Area } from '../src/shared/workspace'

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

test('IPC: no plugin:editor channel is reachable from a view, monitor or player window', () => {
  const chans = ['plugin:editor:open', 'plugin:editor:park', 'plugin:editor:close', 'plugin:editor:list']
  for (const c of chans) {
    assert.ok(!VIEW_INVOKE.has(c) && !PLAYER_INVOKE.has(c) && !Object.hasOwn(VIEW_PANEL_INVOKE, c), c)
    for (const role of ['workspace', 'monitor', 'player', 'worker', undefined] as const) assert.equal(mayInvoke(role, c, 'pluginEditor'), false, `${role} ${c}`)
  }
  for (const c of [...VIEW_INVOKE, ...PLAYER_INVOKE, ...Object.keys(VIEW_PANEL_INVOKE)]) assert.ok(!c.startsWith('plugin:'), `no plugin channel in a view allowlist: ${c}`)
})
