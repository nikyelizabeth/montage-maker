import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  clampMaxMonitors,
  FrameGate,
  HARD_MAX_MONITORS,
  INACTIVE_TEXT,
  monitorId,
  monitorMedia,
  monitorTime,
  openDecision,
  parseMonitorId,
  parseMonitorMessage,
  parseRef,
  resolveMonitor
} from '../src/shared/monitors'
import { mayInvoke, maySend, deliveryOf } from '../src/main/windows'
import type { Project } from '../src/shared/types'

const proj = (scenes: { id: string; panels: string[]; card?: boolean }[]): Project =>
  ({ arrangement: { scenes: scenes.map((s) => ({ id: s.id, card: s.card, panels: s.panels.map((id, i) => ({ id, index: i })) })) } }) as unknown as Project

test('monitor ids round-trip and reject bad input', () => {
  const id = monitorId({ scene: 's:1', panel: 'p 2' })
  assert.deepEqual(parseMonitorId(id), { scene: 's:1', panel: 'p 2' })
  assert.equal(parseMonitorId('a:b:c'), null)
  assert.equal(parseMonitorId(5), null)
  assert.equal(parseRef({ scene: '', panel: 'p' }), null)
  assert.deepEqual(parseRef({ scene: 's', panel: 'p', extra: 1 }), { scene: 's', panel: 'p' })
})

test('the panel is found by id, not position; removal makes it inactive and undo brings it back', () => {
  const ref = { scene: 's2', panel: 'p3' }
  const a = proj([{ id: 's1', panels: ['p1'] }, { id: 's2', panels: ['p1', 'p2', 'p3'] }])
  const t = resolveMonitor(a, ref)
  assert.ok(t.active)
  assert.equal(t.active && t.sceneIndex, 1)
  assert.equal(t.active && t.panelIndex, 2)
  assert.equal(t.label, 'Scene 2 · Panel 3')
  // A scene inserted before it moves it, the monitor still follows the same ids.
  const moved = proj([{ id: 'x', panels: [], card: true }, ...a.arrangement.scenes.map((s) => ({ id: s.id, panels: s.panels.map((p) => p.id) }))])
  const m = resolveMonitor(moved, ref)
  assert.ok(m.active && m.sceneIndex === 2)
  // Panel removed: inactive, label kept from before.
  const gone = resolveMonitor(proj([{ id: 's1', panels: ['p1'] }, { id: 's2', panels: ['p1', 'p2'] }]), ref, t.label)
  assert.deepEqual([gone.active, gone.label, !gone.active && gone.reason], [false, 'Scene 2 · Panel 3', 'panel-removed'])
  assert.equal(resolveMonitor(proj([]), ref).active, false)
  assert.equal(resolveMonitor(null, ref).active, false)
  // Undo restores the same ids: active again, nothing to reset.
  assert.ok(resolveMonitor(a, ref, gone.label).active)
  assert.match(INACTIVE_TEXT, /no longer in the montage/)
})

test('the monitor cap: default 4, hard cap 8, focus an open one, offer closing when full', () => {
  assert.equal(clampMaxMonitors(undefined), 4)
  assert.equal(clampMaxMonitors(99), HARD_MAX_MONITORS)
  assert.equal(clampMaxMonitors(0), 1)
  assert.equal(clampMaxMonitors(2.6), 3)
  assert.deepEqual(openDecision([], 'a', 4), { kind: 'open' })
  assert.deepEqual(openDecision(['a', 'b'], 'a', 4), { kind: 'focus' })
  assert.deepEqual(openDecision(['a', 'b', 'c', 'd'], 'e', 4), { kind: 'full', max: 4, open: ['a', 'b', 'c', 'd'] })
  assert.deepEqual(openDecision(['a', 'b', 'c', 'd'], 'e', 6), { kind: 'open' })
  assert.equal(openDecision(Array.from({ length: 8 }, (_, i) => String(i)), 'z', 100).kind, 'full')
  // Already open wins over full.
  assert.equal(openDecision(['a', 'b', 'c', 'd'], 'c', 4).kind, 'focus')
})

test('frame cap: at most 30 per second, none while hidden', () => {
  const g = new FrameGate()
  let n = 0
  for (let t = 0; t < 1000; t += 4) if (g.allow(t)) n++
  assert.ok(n <= 31 && n >= 28, String(n))
  g.visible = false
  assert.equal(g.allow(5000), false)
  g.visible = true
  assert.equal(g.allow(5000), true)
})

test('the monitor time follows the editor clock, advancing only while playing and stopping at the end', () => {
  assert.equal(monitorTime({ time: 2, playing: false, duration: 10 }, 1000, 5000), 2)
  assert.equal(monitorTime({ time: 2, playing: true, duration: 10 }, 1000, 1500), 2.5)
  assert.equal(monitorTime({ time: 9.9, playing: true, duration: 10 }, 1000, 9000), 10)
  assert.equal(monitorTime({ time: 1, playing: true, duration: 10 }, 2000, 1000), 1)
})

const facts = { protectedPath: false, needsProxy: true, strict: false, proxy: 'media://local/x.mp4' as string | false | undefined, direct: 'media://local/orig.mp4' }

test('protected media rule: editor-supplied urls only; strict or plaintext copies disable the monitor', () => {
  assert.deepEqual(monitorMedia(facts), { ok: true, url: 'media://local/x.mp4' })
  assert.deepEqual(monitorMedia({ ...facts, needsProxy: false }), { ok: true, url: 'media://local/orig.mp4' })
  assert.deepEqual(monitorMedia({ ...facts, proxy: undefined }), { ok: false, wait: true })
  assert.equal(monitorMedia({ ...facts, proxy: false }).ok, false)
  // Protected, not strict: an encrypted preview copy (or the item itself) is fine.
  const enc = `media://local/${encodeURIComponent('C:\\lib\\cache\\a.mp4.mmenc')}`
  assert.deepEqual(monitorMedia({ ...facts, protectedPath: true, proxy: enc }), { ok: true, url: enc })
  assert.deepEqual(monitorMedia({ ...facts, protectedPath: true, needsProxy: false, direct: 'media://local/mmprot%3Aa' }), { ok: true, url: 'media://local/mmprot%3Aa' })
  // A plaintext copy would be needed: disabled with a reason.
  const plain = monitorMedia({ ...facts, protectedPath: true, proxy: 'media://local/C%3A%5Ctemp%5Cx.mp4' })
  assert.ok(!plain.ok && !plain.wait && /unencrypted/.test(plain.reason))
  // Strict: disabled even when a url exists, for photos too.
  for (const needsProxy of [true, false]) {
    const r = monitorMedia({ ...facts, protectedPath: true, strict: true, needsProxy, proxy: enc })
    assert.ok(!r.ok && !r.wait && /strict mode/.test(r.reason))
  }
  assert.equal(monitorMedia({ ...facts, strict: true }).ok, true) // strict only concerns protected media
})

test('monitor messages are validated', () => {
  assert.deepEqual(parseMonitorMessage({ kind: 'clock', time: 1, duration: 5, playing: true }), { kind: 'clock', time: 1, duration: 5, playing: true })
  assert.equal(parseMonitorMessage({ kind: 'clock', time: NaN, duration: 5, playing: true }), null)
  assert.equal(parseMonitorMessage({ kind: 'x' }), null)
  const m = parseMonitorMessage({ kind: 'media', media: { a: { ok: true, url: 'media://u' }, b: { ok: false, wait: true }, c: { ok: false, reason: 'r' }, d: 5 } })
  assert.deepEqual(m, { kind: 'media', media: { a: { ok: true, url: 'media://u' }, b: { ok: false, wait: true }, c: { ok: false, wait: false, reason: 'r' } } })
})

test('monitor windows may only read: no invoke rights, the clock goes to views, control is editor-only', () => {
  assert.equal(mayInvoke('monitor', 'monitor:open'), false)
  assert.equal(mayInvoke('monitor', 'monitor:close'), false)
  assert.equal(mayInvoke('workspace', 'monitor:open'), false)
  assert.equal(maySend('monitor', 'monitor:publish'), false)
  assert.equal(maySend('monitor', 'replica:request'), true)
  assert.equal(maySend('monitor', 'replica:intent'), false)
  assert.equal(maySend('workspace', 'replica:intent'), true)
  assert.match(readFileSync('src/main/replicaRelay.ts', 'utf8'), /role === 'workspace'\) broadcast\('replica:intent'/)
  assert.match(readFileSync('src/renderer/src/store/monitors.ts', 'utf8'), /snap \? !!snap.strict : true/)
  const foreign = parseMonitorMessage({ kind: 'media', media: { a: { ok: true, url: 'http://x/y' } } }) as { media: object }
  assert.equal(Object.keys(foreign.media).length, 0)
  assert.equal(deliveryOf('monitor:message'), 'views')
  assert.equal(deliveryOf('monitor:state'), 'editor')
  assert.equal(mayInvoke('editor', 'monitor:open'), true)
})

test('monitors are always muted: no audio engine in the monitor code, and its video elements are muted', () => {
  for (const f of ['src/renderer/src/MonitorApp.tsx', 'src/renderer/src/preview/monitorPainter.ts']) {
    const src = readFileSync(f, 'utf8')
    assert.ok(!/AudioContext|AudioMixer|new Clock|from '\.\/audio'|from '\.\/clock'|new Audio\(|createElement\('audio'\)|\.muted\s*=\s*false|\.volume\s*=|\.play\(/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), f)
  }
  const pool = readFileSync('src/renderer/src/preview/decoders.ts', 'utf8')
  assert.match(pool, /el\.muted = true/)
  assert.ok(!/muted\s*=\s*false/.test(pool))
})

test('wiring: monitors close on project load, lock (closeViews) and editor close; cap and ids are checked in main', () => {
  const main = readFileSync('src/main/monitorWindows.ts', 'utf8')
  assert.match(main, /createAppWindow\('monitor'/)
  assert.match(main, /openDecision\(/)
  assert.match(main, /parseRef\(/)
  const idx = readFileSync('src/main/index.ts', 'utf8')
  assert.match(idx, /closeMonitors\(\)/)
  const guard = readFileSync('src/main/ipcGuard.ts', 'utf8')
  assert.match(guard, /for \(const role of \['workspace', 'monitor'\] as const\)/)
})
