// check: oneoff owner=pa-run retire-after=never
// PA: Paste Attributes. Run: node planning/app/checks/pa-run.mjs
// Style clip 1 (opacity + scale keyframes via the op layer), select it, Ctrl+Alt+C; select all, Ctrl+Alt+V, tick Transform + Opacity, paste; undo once.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
try {
  app = await startFresh({ port: 9373 })
  const photos = ['images/photo01.png', 'images/photo02.png', 'images/photo03.png', 'images/photo04.png']
  const file = await app.makeProject({ name: 'pa', sceneLength: 4, panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: photos[0] },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: photos[1] },
    { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: photos[2] },
    { rect: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, media: photos[3] }
  ] })
  await app.open(file)
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); return !!b`)
  await wait(1500)
  const kfs = () => app.ev(`return window.__mmPreview.project.arrangement.scenes[0].panels.map((p) => Object.keys(p.clips[0]?.kf ?? {}))`)
  // Style the first clip.
  const styled = await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; const c = p.clips[0];
const t = { kind: 'clip', scene: sc.id, panel: p.id, id: c.id };
const ops = [['opacity', 0, 0.2], ['opacity', 1, 1], ['scale', 0, 1], ['scale', 1, 1.5]].map(([prop, at, value], i) => ({ id: 'k' + i, op: 'keyframe.add', args: { ...t, prop, t: at, value } }));
const r = await window.__mmOps.apply({ v: 1, label: 'pa style', ops }, 'user');
await new Promise((r) => setTimeout(r, 600));
return { ok: r?.ok ?? r }`)
  rec('source clip styled', JSON.stringify((await kfs())[0]) === '["opacity","scale"]', styled)
  // Select clip 1 by clicking the timeline (row 1), copy.
  const info = await app.ev(`const r = document.querySelector('.tl-scroll').getBoundingClientRect(); return { x: r.left, y: r.top }`)
  const click = (x, y) => app.ev(`
const el = document.elementFromPoint(${x}, ${y});
for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, clientX: ${x}, clientY: ${y}, button: 0, pointerId: 1, isPrimary: true }));
return el.className`)
  const sel = (idx) => app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0];
window.__mmSel.set(${JSON.stringify(idx)}.map((i) => sc.id + '/' + sc.panels[i].id + '/' + sc.panels[i].clips[0].id)); return window.__mmSel.get().length`)
  await sel([0])
  await wait(400)
  const key = (k, extra = '') => app.ev(`
const el = document.querySelector('.tl-scroll'); el.focus();
el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, ctrlKey: true, ${extra} bubbles: true }));
return el.className`)
  await key('c', 'altKey: true,')
  await wait(300)
  await app.shot(path.join(shotsDir, 'pa-00-copied.png'))
  const note = await app.ev(`return document.body.innerText.includes('Attributes copied')`)
  rec('copy confirmed in the timeline note', note, { note })
  await sel([0, 1, 2, 3])
  await wait(300)
  await key('v', 'altKey: true,')
  await wait(500)
  await app.shot(path.join(shotsDir, 'pa-01-dialog.png'))
  const dlg = await app.ev(`const d = document.querySelector('[aria-label="Paste Attributes"]'); return d ? [...d.querySelectorAll('label')].map((l) => l.textContent.slice(0, 40)) : null`)
  rec('dialog lists only what the source has', Array.isArray(dlg) && dlg.length === 3, dlg)
  await app.ev(`for (const l of document.querySelectorAll('[aria-label="Paste Attributes"] label')) { if (/^Transform|^Opacity/.test(l.textContent.trim())) l.querySelector('input').click() } return 1`)
  await wait(300)
  await app.ev(`const b = [...document.querySelectorAll('[aria-label="Paste Attributes"] button.primary')][0]; b.click(); return b.textContent`)
  await wait(800)
  const after = await kfs()
  rec('pasted onto the other three clips', after.slice(1).every((k) => k.includes('opacity') && k.includes('scale')), after)
  await app.shot(path.join(shotsDir, 'pa-02-pasted.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); return 1`)
  await wait(600)
  const undone = await kfs()
  rec('one Undo reverts all three', undone.slice(1).every((k) => k.length === 0), undone)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'pa-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
