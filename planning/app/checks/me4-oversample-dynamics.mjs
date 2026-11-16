// check: oneoff owner=R12b-ME4-oversample-dynamics retire-after=1.6.14
// Compressor / limiter Oversampling choice in the real app: a track with a Compressor (saved at 8x) and a Limiter (4x, true
// peak) opens in "Effects on Voice"; each editor shows Oversampling 1x / 2x / 4x / 8x with the saved choice selected; picking
// 2x on the compressor is one undo step (Ctrl Z gives 8x back). Shots of both editors in Mirage and Light.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/me4-oversample-dynamics.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { newInsert, defaultParams, canonicalParams, fullParams } = await import('../../../src/shared/audioInserts.ts')

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-me4-os-'))
const wav = path.join(scratch, 'tone.wav')
const projectFile = path.join(scratch, 'oversample.montage.json')
{
  const SR = 48000, frames = SR * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const s = Math.round(Math.sin((2 * Math.PI * 440 * i) / SR) * 0.4 * 32767); buf.writeInt16LE(s, 44 + i * 4); buf.writeInt16LE(s, 46 + i * 4) }
  writeFileSync(wav, buf)
}
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9401 : 9402, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
async function saved() {
  const was = existsSync(projectFile) ? readFileSync(projectFile, 'utf8') : null
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  for (let i = 0; i < 60; i++) {
    await wait(300)
    if (!existsSync(projectFile)) continue
    const now = readFileSync(projectFile, 'utf8')
    if (now !== was) { try { return JSON.parse(now) } catch { /* still being written */ } }
  }
  return was ? JSON.parse(was) : null
}
// visible = on screen once scrolled to (the compressor's 11 controls scroll inside the dialog)
const editorOf = (type) => `const ed = document.querySelector('[data-testid="fx-editor"][data-insert-type="${type}"]'); if (!ed) return null;
  const os = ed.querySelector('[data-key="oversample"]'); if (!os) return { noParam: true };
  os.scrollIntoView({ block: 'nearest' }); await new Promise((x) => setTimeout(x, 200));
  const r = ed.getBoundingClientRect(), o = os.getBoundingClientRect(), d = ed.closest('.ui-dialog')?.getBoundingClientRect();
  return { tabs: [...os.querySelectorAll('[role="tab"]')].map((b) => b.textContent.trim()), selected: os.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim() ?? null,
    label: os.textContent.replace(/1x|2x|4x|8x/g, '').trim(), visible: o.width > 0 && o.height > 0 && o.bottom <= innerHeight && o.right <= innerWidth,
    inside: !!(d && r.left >= d.left - 1 && r.right <= d.right + 1) }`
const openEditor = async (type) => {
  // the strip chip already opens the first insert's editor; its open button would toggle it shut again
  if (await app.ev(editorOf(type)).catch(() => null)) return app.ev(editorOf(type))
  await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="${type}"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  return poll(editorOf(type), 6000)
}
const voiceOf = (p) => p?.music?.tracks.find((t) => t.id === 'os-voice')?.inserts ?? []

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported onto a track and the project saved', !!src)

  const comp = newInsert('c1', 'compressor'); const cp = defaultParams('compressor'); cp[10] = 8; comp.params = canonicalParams('compressor', cp)
  const lim = newInsert('l1', 'limiter'); const lp = defaultParams('limiter'); lp[3] = 1; lp[4] = 4; lim.params = canonicalParams('limiter', lp)
  project.music.tracks = [{ ...src, id: 'os-voice', name: 'Voice', pan: 0, gainDb: 0, inserts: [comp, lim] }]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="os-voice"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Voice strip shown in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="os-voice"]')`, 10000))
  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="os-voice"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)

  for (const [type, want] of [['compressor', '8x'], ['limiter', '4x']]) {
    const ed = await openEditor(type)
    out[type] = ed
    check(`${type}: Oversampling 1x / 2x / 4x / 8x shown, saved ${want} selected, visible, editor inside the dialog`,
      ed && JSON.stringify(ed.tabs) === JSON.stringify(['1x', '2x', '4x', '8x']) && ed.selected === want && /Oversampling/.test(ed.label) && ed.visible && ed.inside, ed)
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.ev(`document.querySelector('[data-testid="fx-editor"] [data-key="oversample"]')?.scrollIntoView({ block: 'nearest' }); return true`)
      const f = path.join(shotsDir, `me4-os-${type}-${t.id}-${size}.png`)
      await app.shot(f)
      out.shots.push(f)
    }
    await app.ev(look(THEMES[0]))
  }

  // compressor: 2x is one change, Ctrl Z gives 8x back
  await openEditor('compressor')
  await app.ev(`[...document.querySelectorAll('[data-testid="fx-editor"] [data-key="oversample"] [role="tab"]')].find((b) => b.textContent.trim() === '2x')?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const a = voiceOf(await saved()).find((x) => x.id === 'c1')
  check('picking 2x stores oversample 2 on the compressor', a && fullParams('compressor', a.params)[10] === 2, a?.params)
  await app.ev(`document.activeElement?.blur?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return true`)
  const u = voiceOf(await saved()).find((x) => x.id === 'c1')
  check('Ctrl Z: 8x again (one undo step)', u && fullParams('compressor', u.params)[10] === 8, u?.params)
  check('4 editor shots (2 editors x Mirage, Light)', out.shots.length === 4 && out.shots.every((f) => existsSync(f)))
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
