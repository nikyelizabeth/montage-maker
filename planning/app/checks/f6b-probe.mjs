// check: oneoff owner=f6b-probe retire-after=never
// F6b probe: Rebuild banner before/after a split background. Run: node planning/app/checks/f6b-probe.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
let app
const banner = () => app.ev(`return { banner: !!document.querySelector('button.warn-text'), gen: window.__mmPreview.project.arrangement.generatedFrom ?? null, hash: window.__mmPreview.project.arrangement.edited ?? null }`)
try {
  app = await startFresh({ port: 9373 })
  const f = await app.makeProject({ name: 'f6b-probe', background: '#202020', sceneLength: 3, panels: [{ rect: { x: 0.35, y: 0.3, w: 0.3, h: 0.4 }, media: 'images/photo02.png' }] })
  await app.open(f)
  await wait(1500)
  console.log('before', JSON.stringify(await banner()))
  const rb = await app.ev(`const b = document.querySelector('button.warn-text'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); const c = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Rebuild'); c?.click(); await new Promise((r) => setTimeout(r, 1500)); return { clicked: !!b, confirm: c?.textContent ?? null }`)
  console.log('rebuild click', JSON.stringify(rb), JSON.stringify(await banner()))
  await app.ev(`await window.__mmOps.apply({ v: 1, label: 'x', ops: [{ id: 'o0', op: 'background.addLayer', args: { scope: 'project', color: '#cc0000' } }] }, 'user'); await new Promise((r) => setTimeout(r, 900)); return 1`)
  console.log('after addLayer', JSON.stringify(await banner()))
  await app.ev(`await window.__mmOps.apply({ v: 1, label: 'y', ops: [{ id: 'o1', op: 'background.split', args: { scope: 'project', preset: 'cols2', index: 0 } }] }, 'user'); await new Promise((r) => setTimeout(r, 900)); return 1`)
  console.log('after split', JSON.stringify(await banner()))
  await app.ev(`await window.__mmOps.apply({ v: 1, label: 'z', ops: [{ id: 'o2', op: 'scene.setDuration', args: { scene: 0, duration: 4 } }] }, 'user').catch(() => 0); await new Promise((r) => setTimeout(r, 900)); return 1`).catch(() => 0)
  console.log('after hand edit', JSON.stringify(await banner()))
  await app.ev(`await window.__mmOps.apply({ v: 1, label: 'w', ops: [{ id: 'o3', op: 'background.split', args: { scope: 'project', preset: 'cols2', index: 1 } }] }, 'user'); await new Promise((r) => setTimeout(r, 900)); return 1`)
  console.log('after 2nd split', JSON.stringify(await banner()))
  await app.exportClip('f6b-probe').then((x) => console.log('exported', x), (e) => console.log('export', String(e)))
  console.log('after export', JSON.stringify(await banner()))
  await app.shot(path.join(shotsDir, 'f6b-probe.png'))
} catch (e) { console.log(String(e?.stack ?? e)) } finally { await app?.stop(); process.exit(0) }
