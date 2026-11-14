// check: oneoff owner=ux-click-probe-old retire-after=never
// Probe of the 1.6.6 UI for the baseline paths of jobs 6, 7, 9, 11 (UX-video-efficiency-measure-c cp3). Not a measurement.
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh } from './lib/fresh.mjs'
const video = path.join(tmpdir(), 'mm-ux-count-fixture', 'ux-video.mp4')
const app = await startFresh({ port: 9377, app: path.join(tmpdir(), 'mm-1.6.6-base', 'resources', 'app.asar'), env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
try {
  const f = await app.makeProject({ name: 'ux-probe', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: video, mediaInfo: { kind: 'video', width: 640, height: 480, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ], sceneLength: 4 })
  await app.open(f)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  await app.ev(`const p = window.__mmPreview.project; const s = p.arrangement.scenes[0]; const q = s.panels[0]; window.__mmSel.set([s.id + '/' + q.id + '/' + q.clips[0].id]); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const dump = (tag) => app.ev(`const re = /volume|level|gain|transition|title|text|lut|colou?r|look|filter|grade|fade/i; const out = [...document.querySelectorAll('button, select, input, summary, label, [role="tab"]')].map((e) => ((e.getAttribute('data-testid') ?? '') + '|' + (e.getAttribute('aria-label') ?? '') + '|' + (e.title ?? '') + '|' + e.textContent.trim().slice(0, 30)).replace(/\\s+/g, ' ')).filter((t) => re.test(t)); return [...new Set(out)].slice(0, 50)`).then((r) => console.log(tag, JSON.stringify(r)))
  await dump('base')
  for (const tab of ['General', 'Layout', 'Media & Timing', 'Text', 'Background', 'Effects', 'Audio']) {
    const ok = await app.ev(`const b = [...document.querySelectorAll('button')].filter((x) => x.textContent.trim() === ${JSON.stringify(tab)}).pop(); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
    console.log('TAB', tab, ok)
    await dump('  ' + tab)
  }
} finally { await app.stop(); process.exit(0) }
