// check: oneoff owner=h1-probe retire-after=never
import { startFresh } from './lib/fresh.mjs'
const app = await startFresh({ port: 9371 })
try {
  const f = await app.makeProject({ name: 'probe', panels: [{ rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' }, { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }] })
  try { await app.open(f) } catch (e) { console.log('open failed', e.message) }
  console.log(JSON.stringify(await app.ev(`const p = window.__mmPreview.project; const a = p.arrangement; return { dur: a.duration, media: p.media.map((m) => m.id), text: document.body.innerText.slice(0, 300), dialogs: [...document.querySelectorAll('.modal button')].map((b) => b.textContent) }`), null, 1))
  await app.shot('planning/app/shots/h1-probe.png')
} finally { await app.stop() }
