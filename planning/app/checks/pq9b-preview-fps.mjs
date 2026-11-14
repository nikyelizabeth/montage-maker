// check: oneoff owner=pq9b-preview-fps retire-after=never
// PQ-9b item 1 (preview fps): plays a fixture project in the Preview and counts the distinct, exact frames drawn per second.
// No app code changed: the engine's render() is wrapped from the page (check-only), so the numbers are what the loop really draws.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/pq9b-preview-fps.mjs
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

let app
try {
  const data = path.join(tmpdir(), 'mm-h1', `pq9b-fps-${Date.now()}`)
  app = await startFresh({ port: 9378, data, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] })
  const file = await app.makeProject({ name: 'pq9bfps', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }] })
  await app.open(file)
  await wait(1500)
  const r = await app.ev(`
const e = window.__mmPreview;
e.pause(); e.seek(0);
if (!(await e.settled(10000))) return { error: 'not settled' };
const fps = e.project.render.fps;
const orig = e.render.bind(e);
const frames = new Set(); let calls = 0, exactCalls = 0, worst = 0, last = performance.now();
e.render = (t, playing) => {
  const now = performance.now(); worst = Math.max(worst, now - last); last = now;
  const ex = orig(t, playing); calls++;
  if (playing && ex) { exactCalls++; frames.add(Math.floor(t * fps + 1e-6)); }
  return ex;
};
await e.play();
await new Promise((r) => setTimeout(r, 1500)); // warm-up (first play starts decoders)
const warm = { calls, media: e.clock.now() };
frames.clear(); calls = 0; exactCalls = 0; worst = 0; last = performance.now();
const t0 = performance.now(); const from = e.clock.now();
await new Promise((r) => setTimeout(r, 3000));
const secs = (performance.now() - t0) / 1000; const to = e.clock.now();
e.pause(); delete e.render;
return { warmMediaSecs: warm.media, stalled: !!e.stalled, projectFps: fps, secs, mediaSecs: to - from, calls, exactCalls, distinctFrames: frames.size, distinctFramesPerSec: frames.size / secs, loopCallsPerSec: calls / secs, worstGapMs: worst };`, 40000)
  console.log(JSON.stringify(r))
  console.log(r?.error ? 'FAIL ' + r.error : 'PASS  preview fps measured')
} catch (e) {
  console.log('FAIL', String(e.message ?? e).slice(0, 400))
} finally {
  await app?.stop()
  process.exit(0)
}
