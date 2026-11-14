// check: oneoff owner=k10-dbg retire-after=never
import { startFresh, wait } from './lib/fresh.mjs'
let app
try {
  app = await startFresh({ port: 9372 })
  const f = await app.makeProject({ name: 'k10', sceneLength: 4, panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(f)
  await wait(2000)
  console.log(JSON.stringify(await app.ev(`
const r = await window.__mmOps.apply({ v: 1, label: 'k', ops: [{ id: 'a', op: 'marker.add', args: { t: 1, name: 'X' } }] }, 'user');
await new Promise((r) => setTimeout(r, 800));
const viaOps = window.__mmPreview.project.arrangement.markers ?? null;
const el = document.querySelector('.tl-scroll');
el.focus();
el.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }));
await new Promise((r) => setTimeout(r, 800));
return { r: JSON.stringify(r).slice(0, 400), viaOps, afterKey: window.__mmPreview.project.arrangement.markers ?? null, note: (document.body.innerText.match(/[^\\n]*marker[^\\n]*/gi) ?? []).slice(0, 5), editableAttr: el.getAttribute('aria-label') }`)))
} catch (e) { console.log(String(e?.stack ?? e)) } finally { await app?.stop(); process.exit(0) }
