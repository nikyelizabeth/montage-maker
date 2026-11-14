// check: oneoff owner=ui7d-discover retire-after=never
// UI-7d discovery: which elements can be driven to select a clip / panel / scene.
import { startFresh, wait } from './lib/fresh.mjs'
let app
try {
  app = await startFresh({ port: 9385 })
  const file = await app.makeProject({
    name: 'ui7d',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  await wait(2500)
  await app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); b?.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return 1`)
  console.log(JSON.stringify(await app.ev(`
const q = (s) => [...document.querySelectorAll(s)].slice(0, 6).map((e) => ({ tag: e.tagName, cls: e.className?.toString().slice(0, 60), tab: e.getAttribute('tabindex'), r: (({x,y,width,height}) => [x|0,y|0,width|0,height|0])(e.getBoundingClientRect()) }));
return { canvases: q('canvas'), tl: q('[class*=timeline]'), scene: q('[class*=scene]'), prev: q('[class*=preview]'), tabbable: q('[tabindex="0"]') }`), null, 1))
} catch (e) {
  console.log('ERR', String(e))
} finally {
  if (app) await app.stop()
}
