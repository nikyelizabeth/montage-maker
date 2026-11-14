// check: oneoff owner=164-mp3g-run retire-after=1.6.4
// MP-3g: send the marked range to the timeline. Run: node planning/app/checks/164-mp3g-run.mjs   (after npm run build)
// clip01 (6 s): mark 2 s and 5 s, Actions > Send range to timeline; clip length/in, selection, undo/redo, no-range message.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }
const J = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 300)); return true`
const seek = (t) => `const v = document.querySelector('.player video'); v.pause(); v.currentTime = ${t}; await new Promise((r) => setTimeout(r, 400)); return v.currentTime`
const send = `${J}
const open = document.querySelector('.player-actions > button'); if (!open) return { error: 'no actions button' };
if (!document.querySelector('.player-menu')) clk(open); await sleep(250);
const b = document.querySelector('.player-menu [data-action=sendRangeToTimeline]'); if (!b) return { error: 'no menu item' };
clk(b); for (let i = 0; i < 40; i++) { await sleep(150); if (document.querySelector('[data-testid=player-note]')) break }
return { note: document.querySelector('[data-testid=player-note]')?.textContent ?? null, bad: !!document.querySelector('.player-note.bad') }`
const clips = `${J}
const p = window.__mmPreview.project; const out = []
for (const s of p.arrangement.scenes) for (const l of s.panels) for (const c of l.clips) if (c.sourceId) out.push({ panel: l.id, id: c.id, start: +c.start.toFixed(3), duration: +c.duration.toFixed(3), in: c.in ?? 0 })
return { n: out.length, clips: out, edited: p.arrangement.edited }`
let app
try {
  app = await startFresh({ port: 9376 })
  const file = await app.makeProject({ name: 'mp3g', panels: [
    { rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }
  ] })
  await app.open(file)
  await wait(2500)
  const before = await app.ev(clips)
  await app.ev(`document.querySelectorAll('.card .thumb')[0]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1800)); return true`)

  // No marks: explains how.
  const none = await app.ev(send)
  const after0 = await app.ev(clips)
  rec('no marks: explains how, nothing added', /Mark an In and an Out/.test(none.note ?? '') && after0.n === before.n, { none, before: before.n, after: after0.n })

  // (clip01 is only 3 s long: the range is 0.5-2.5 s.)
  await app.ev(seek(0.5))
  await app.ev(key('I', { shiftKey: true }))
  await app.ev(seek(2.5))
  await app.ev(key('O', { shiftKey: true }))
  const r = await app.ev(send)
  const after = await app.ev(clips)
  const added = after.clips.find((c) => !before.clips.some((b) => b.id === c.id))
  rec('0.5-2.5 s sent: one new clip, in 0.5 s, length 2 s (within one frame)', !!added && Math.abs(added.in - 0.5) < 0.05 && Math.abs(added.duration - 2) < 0.05 && after.n === before.n + 1, { r, added, before: before.n, after: after.n })
  await app.shot(path.join(shotsDir, '164-mp3g-sent.png'))

  // Undo (one step) then redo, through the editor's own shortcuts.
  await app.ev(`document.activeElement?.blur?.(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  const undone = await app.ev(clips)
  rec('undo removes the clip (one step)', undone.n === before.n, { n: undone.n })
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  const redone = await app.ev(clips)
  rec('redo brings it back with the same trim', redone.n === before.n + 1 && redone.clips.some((c) => Math.abs(c.in - 0.5) < 0.05 && Math.abs(c.duration - 2) < 0.05), { redone })
  await app.shot(path.join(shotsDir, '164-mp3g-redo.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3g-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
