// check: oneoff owner=IN-sync-b retire-after=never
// IN-sync-b: real app, isolated data (%TEMP%). File > Import > "Sync camera clips with recorder audio…".
//  Synthetic WAVs: camera speech-like noise, recorder = same noise 2 s later (matched, offset -2.000 s),
//  plus a repetitive click track on both sides (ambiguous/not matched: refused, nothing applied).
// Shots: planning/app/shots/in-sync-<setup|results>-<theme>-<size>.png (mirage, light).
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/in-sync-ui.mjs [1366x768]
import { mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = process.argv[2] ?? '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-in-sync-'))
const RATE = 8000
const wav = (samples) => {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}
const speech = (sec, seed) => {
  const out = new Float32Array(sec * RATE)
  let s = seed
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  for (let i = 0; i < out.length; ) {
    const len = Math.floor((0.05 + rnd() * 0.3) * RATE), amp = rnd() < 0.3 ? 0.02 : 0.2 + rnd() * 0.7
    for (let k = 0; k < len && i < out.length; k++, i++) out[i] = (rnd() * 2 - 1) * amp
  }
  return out
}
const clicks = new Float32Array(20 * RATE)
for (let t = 0; t < 20; t++) for (let k = 0; k < 400; k++) clicks[t * RATE + k] = 0.8 * (k % 2 ? 1 : -1)
const cam = speech(20, 7)
const late = new Float32Array(cam.length + 2 * RATE)
late.set(cam, 2 * RATE)
const files = { camSpeech: 'A001_speech.wav', camClicks: 'A002_clicks.wav', recSpeech: 'REC_speech.wav', recClicks: 'REC_clicks.wav' }
const P = (n) => path.join(scratch, n)
writeFileSync(P(files.camSpeech), wav(cam)); writeFileSync(P(files.camClicks), wav(clicks))
writeFileSync(P(files.recSpeech), wav(late)); writeFileSync(P(files.recClicks), wav(clicks))

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const app = await startFresh({
  port: 9548,
  env: {
    MM_TEST_WINDOW_SIZE: size,
    MM_TEST_INGEST_SYNC_VIDEOS: [P(files.camSpeech), P(files.camClicks)].join(';'),
    MM_TEST_INGEST_SYNC_RECORDERS: [P(files.recSpeech), P(files.recClicks)].join(';')
  }
})
const click = (tid) => app.ev(`const b = document.querySelector('[data-testid="${tid}"]'); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const waitFor = (tid) => app.ev(`for (let i = 0; i < 120 && !document.querySelector('[data-testid="${tid}"]'); i++) await new Promise((r) => setTimeout(r, 250)); return !!document.querySelector('[data-testid="${tid}"]')`)
const openPanel = () =>
  app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
const file = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File');
if (!file) return 'no File menu';
file.click(); await wait(600);
const sub = [...document.querySelectorAll('button[role="menuitem"][aria-haspopup="menu"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim() === 'Import');
if (!sub) return 'no Import submenu';
sub.click(); await wait(400);
const item = [...document.querySelectorAll('button[role="menuitem"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim().startsWith('Sync camera'));
if (!item) return 'no sync item; rows: ' + [...document.querySelectorAll('button[role="menuitem"] .menu-label')].map((s) => s.textContent.trim()).join(' | ');
if (item.disabled) return 'sync item disabled';
item.click(); await wait(600);
return !!document.querySelector('[data-testid="sync-panel"]')`)
const shoot = async (kind) => {
  for (const t of [{ id: 'mirage', theme: 'dark' }, { id: 'light', theme: 'light' }]) {
    await app.ev(`document.documentElement.dataset.theme = ${JSON.stringify(t.theme)}; await new Promise((x) => setTimeout(x, 400)); return true`)
    await app.shot(path.join(shotsDir, `in-sync-${kind}-${t.id}-${size}.png`))
  }
  await app.ev(`document.documentElement.dataset.theme = 'dark'; return true`)
}

try {
  const made = await app.makeProject({
    name: 'Sync', resolution: '1920x1080', fps: 30, sceneLength: 4,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }]
  })
  await app.open(made)
  await wait(1500)
  const opened = await openPanel()
  check('open panel from File > Import', opened === true, opened)
  check('Analyse disabled before choosing files', (await app.ev(`return document.querySelector('[data-testid="sync-run"]')?.disabled === true`)) === true)
  await shoot('setup')
  await click('sync-pick-video')
  await click('sync-pick-recorder')
  check('Analyse enabled after choosing', (await app.ev(`return document.querySelector('[data-testid="sync-run"]')?.disabled === false`)) === true)
  await click('sync-run')
  check('results table appears', await waitFor('sync-results'))
  const rows = await app.ev(`return [...document.querySelectorAll('[data-testid="sync-row"]')].map((r) => ({ status: r.dataset.status, text: r.textContent }))`)
  check('two rows', rows?.length === 2, rows)
  check('speech clip matched to REC_speech at -2.000 s', rows?.[0]?.status === 'matched' && /REC_speech/.test(rows[0].text) && /−2\.0\d\d s/.test(rows[0].text), rows?.[0])
  check('click-track clip is ambiguous and refused (nothing applied)', rows?.[1]?.status === 'ambiguous' && /Nothing was applied/.test(rows[1].text), rows?.[1])
  await shoot('results')
  await click('sync-close')
  check('panel closes', !(await app.ev(`return !!document.querySelector('[data-testid="sync-panel"]')`)))
} catch (err) {
  check('no exception', false, String(err?.stack ?? err))
} finally {
  await app.close?.()
}
const failed = results.filter((r) => !r.pass).length
console.log(failed ? `FAILED ${failed}/${results.length}` : `ALL PASS ${results.length}`)
process.exit(failed ? 1 : 0)
