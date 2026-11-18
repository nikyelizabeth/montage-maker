// check: oneoff owner=FIX-REVIEW-1.6.15-ml retire-after=never
// FIX-REVIEW-1.6.15-ml M4: the Music Video assists are in Ctrl K (Music Video studio, Advanced). Isolated data (startFresh),
// musicStudio flag on, no audio hardware.
// 1. Ctrl K lists the assist toggles, the suggestion actions, Apply hit effects, Sync / Build angles and Switch to angle 1..9.
// 2. Running "Show song energy" from Ctrl K flips the Energy bar button (on by default: off, then on again).
// 3. "Switch to angle 3" is listed but not available while Takes is off. Shot: Mirage 1366x768 with the search open.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-review-1615-mv-ctrlk.mjs (after npm run build)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 1200)) }
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-mvctrlk-'))
const wav = path.join(dir, 'song.wav')
{
  const sr = 48000
  const frames = sr * 8
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const v = Math.round(Math.sin(2 * Math.PI * 110 * t) * (t % 0.5 < 0.1 ? 0.9 : 0.2) * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9581, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const studio = (id, key) => app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Digit${key}', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return !!b`)

const SEARCH = `
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = async () => {
    let dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]');
    if (!dlg) {
      document.body.focus();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
      await wait(700);
      dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]');
    }
    return dlg;
  };
  const type = async (dlg, q) => {
    const inp = dlg.querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, q);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(500);
    return [...dlg.querySelectorAll('[role="option"]')].map((o) => ({ text: (o.textContent || '').trim(), disabled: o.getAttribute('aria-disabled') === 'true', el: o }));
  };
`

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'MvCtrlK', resolution: '1280x720', fps: 30, sceneLength: 8, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  const sr = 48000
  project.music = {
    version: 1, sampleRate: sr, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], master: { gainDb: 0 }, markers: [],
    sources: [{ id: 'src1', ref: wav, name: 'song.wav', duration: 8, channels: 2, sampleRate: sr }],
    tracks: [{ id: 'trk1', type: 'audio', name: 'Song', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'mc1', media: { kind: 'music', id: 'src1' }, sourceStart: 0, length: 8 * sr, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }]
  }
  const file = path.join(dir, 'mvctrlk.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(2000)
  await studio('combined', '3')
  await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); return true`)
  const bar = await poll(`return document.querySelector('[data-testid="mv-assist-energy"]') ? true : null`, 20000)
  check('0. Music Video assists bar is on screen', bar)

  const listed = await app.ev(SEARCH + `
    const dlg = await open();
    if (!dlg) return { ok: false, why: 'no Command Search' };
    const want = ['Show song energy', 'Show suggested cuts', 'Show footage coverage', 'Show song hits', 'Next suggested cut', 'Accept suggested cut', 'Dismiss suggested cut', 'Apply hit effects', 'Sync takes to the song', 'Build angles', ...[1,2,3,4,5,6,7,8,9].map((n) => 'Switch to angle ' + n)];
    const missing = [];
    for (const w of want) { const rows = await type(dlg, w); if (!rows.some((r) => r.text.includes(w))) missing.push(w) }
    const angle3 = (await type(dlg, 'Switch to angle 3')).find((r) => r.text.includes('Switch to angle 3'));
    const energyBefore = document.querySelector('[data-testid="mv-assist-energy"]')?.getAttribute('aria-pressed');
    return { ok: missing.length === 0, missing, angle3: angle3 ? { text: angle3.text, disabled: angle3.disabled } : null, energyBefore };
  `, 60000)
  check('1. Ctrl K lists every Music Video assist command (19)', listed?.ok === true, listed)
  check('3. Switch to angle 3 is listed but not available while Takes is off', listed?.angle3 && listed.angle3.disabled === true, listed?.angle3)

  const runEnergy = () => app.ev(SEARCH + `
    const dlg = await open();
    const rows = await type(dlg, 'Show song energy');
    const row = rows.find((r) => r.text.includes('Show song energy'));
    row?.el.click();
    await wait(800);
    const btn = document.querySelector('[data-testid="mv-assist-energy"]');
    return { clicked: !!row, pressed: btn?.getAttribute('aria-pressed') };
  `, 20000)
  const r1 = await runEnergy()
  const r2 = await runEnergy()
  // Energy starts on (default); each Ctrl K run flips the same state the bar button shows.
  check('2. Ctrl K "Show song energy" toggles the Energy bar button (off, then on again)', r1?.clicked && r2?.clicked && r1.pressed !== listed?.energyBefore && r2.pressed === listed?.energyBefore, { before: listed?.energyBefore, r1, r2 })

  // Shot with the search open on the assists.
  await app.ev(SEARCH + `const dlg = await open(); await type(dlg, 'suggested cut'); return true`, 15000)
  const shot = path.join(shotsDir, `fix-review-1615-mv-ctrlk-mirage-${size}.png`)
  await app.shot(shot)
  check('shot', existsSync(shot), shot)
} catch (e) {
  check('harness threw', false, String(e?.stack || e))
} finally {
  await app.close?.().catch?.(() => {})
  const failed = results.filter((r) => !r.pass)
  console.log(JSON.stringify({ pass: failed.length === 0, results }, null, 2))
  process.exit(failed.length ? 1 : 0)
}
