// check: oneoff owner=k2-run retire-after=never
// K2: keyframe diamond / lane / easing on one clip. Run: node planning/app/checks/k2-run.mjs [step]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
try {
  app = await startFresh({ port: 9372 })
  const file = await app.makeProject({ name: 'k2', sceneLength: 4, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { kind: 'video', width: 640, height: 360, naturalDuration: 8 } }] })
  await app.open(file)
  await wait(1500)
  // The editable timeline only exists in Advanced mode.
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); return !!b`)
  await wait(1500)
  const info = await app.ev(`
const sc = document.querySelector('.tl-scroll'); const r = sc.getBoundingClientRect();
return { x: r.left, y: r.top, w: r.width, h: r.height, dpr: window.devicePixelRatio, text: document.title }`)
  console.log(JSON.stringify(info))
  const click = async (x, y) => app.ev(`
const el = document.elementFromPoint(${x}, ${y});
for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, clientX: ${x}, clientY: ${y}, button: 0, pointerId: 1, isPrimary: true }));
return el.className`)
  console.log(await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; const c = p.clips[0];
window.__mmSel.set([sc.id + '/' + p.id + '/' + c.id]); return window.__mmSel.get()`))
  await wait(600)
  await app.shot(path.join(shotsDir, 'k2-00-expanded.png'))
  await wait(500)
  await app.shot(path.join(shotsDir, 'k2-01-selected.png'))
  // The volume diamond sits in the Clips section (General tab) of the Properties panel.
  await app.ev(`const l = [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim() === 'Clips'); l?.click(); return !!l`)
  await wait(600)
  await app.ev(`const hs = [...document.querySelectorAll('button.section-toggle[aria-expanded=false]')].filter((x) => /^\\s*Clips\\b/.test(x.textContent)); hs.forEach((h) => h.click()); return hs.length`)
  await wait(600)
  const dom = await app.ev(`return { lane: !!document.querySelector('[data-testid=kf-lane]'), diamond: !!document.querySelector('.kf-diamond'), insp: [...document.querySelectorAll('summary')].map((s) => s.textContent).slice(0, 12) }`)
  rec('selected clip shows lane', dom.lane, dom)
  rec('inspector diamond visible', dom.diamond, dom)
  await app.shot(path.join(shotsDir, 'k2-02-audio-tab.png'))
  const added = await app.ev(`
const d = document.querySelector('.kf-diamond'); if (!d) return null; d.click(); await new Promise((r) => setTimeout(r, 600));
const sc = window.__mmPreview.project.arrangement.scenes[0]; return sc.panels[0].clips[0].kf ?? null`)
  rec('diamond click adds a volume keyframe', !!added?.volume, added)
  await app.shot(path.join(shotsDir, 'k2-03-added.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'k2-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
