// check: oneoff owner=g4-debug retire-after=never
// G4 debug: what the Preview's panelBgPaint returns for the picture and video panels.
import path from 'node:path'
import { startFresh } from './lib/fresh.mjs'

const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')
const lm = (id, rel, kind, extra = {}) => ({ id, path: path.join(tm, rel), name: path.basename(rel), kind, naturalDuration: null, width: 640, height: 480, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false, ...extra })
let app
try {
  app = await startFresh({ port: 9371 })
  const file = await app.makeProject({
    name: 'g4d', sceneLength: 2,
    layerMedia: [lm('gimg', 'images/photo05.png', 'image'), lm('gvid', 'videos/clip03.mp4', 'video', { width: 640, height: 360, naturalDuration: 3 })],
    panels: [
      { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: 'images/photo02.png', bg: { media: 'gimg' } },
      { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo03.png', bg: { media: 'gvid' } }
    ]
  })
  await app.open(file)
  console.log(JSON.stringify(await app.ev(`
const e = window.__mmPreview; const p = e.project; const sc = p.arrangement.scenes[0];
const lmedia = (p.layerMedia ?? []).map((m) => ({ id: m.id, path: m.path, kind: m.kind, missing: m.missing }));
const url0 = e.layerUrl(p.layerMedia[0]); const url1 = e.layerUrl(p.layerMedia[1]);
await new Promise((r) => setTimeout(r, 1500));
const a = e.panelBgPaint(sc, sc.panels[0], 0, 0, 0, false, false, () => {});
const b = e.panelBgPaint(sc, sc.panels[1], 1, 0, 0, false, false, () => {});
return { lmedia, url0, url1, a: a && { a: a.a, frame: !!a.frame, color: a.color }, b: b && { a: b.a, frame: !!b.frame } };`, 20000), null, 1))
} catch (e) {
  console.log('ERR', e?.stack ?? e)
} finally {
  await app?.stop()
  process.exit(0)
}
