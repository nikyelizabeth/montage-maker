// check: oneoff owner=UIREVIEW-R12b-combined retire-after=1.6.13
// UI review evidence for the Audio follower card in the Modulation dialog: Kick -> Pad volume (normal), a follower listening
// to a later track (notice), one listening to a removed track (notice). Pad and Master carry an EQ so the Modulate picker
// shows effect targets. Shots of the follower cards in all 7 themes; picker options and notices recorded as text.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation-follower.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// A high-pass insert with its stored defaults (frequency 80 Hz, slope 12 dB/oct): gives the picker effect targets.
const newInsert = (id) => ({ id, type: 'highpass', bypass: false, mix: 1, params: [80, 12] })

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-uir-fol-'))
const wav = path.join(scratch, 'tone.wav')
const projectFile = path.join(scratch, 'uir-fol.montage.json')
const SR = 48000
{
  const frames = SR * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / SR) * 0.25 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9419 : 9420, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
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
const shot = async (name) => { const f = path.join(shotsDir, `uireview-mixer-modulation-follower-${name}-${size}.png`); await app.shot(f); out.shots.push(path.basename(f)) }
const DLG = '[data-testid="modulation-dialog"]'
const CARD = `${DLG} [data-testid="mod-card"]`
const scrollTo = (i) => app.ev(`const c = document.querySelectorAll('${CARD}')[${i}]; const l = document.querySelector('${DLG} .mod-list'); if (!c || !l) return null; l.scrollTop = c.offsetTop - l.offsetTop; await new Promise((r) => setTimeout(r, 400)); return l.scrollTop`)

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported and the project saved', !!src)
  const clip = (s) => src.clips.map((c) => ({ ...c, id: `${c.id}-${s}` }))
  project.music.tracks = [
    { ...src, id: 'kick', name: 'Kick', gainDb: 0, clips: clip('k') },
    { ...src, id: 'pad', name: 'Pad', gainDb: 0, clips: clip('p'), inserts: [newInsert('pad-eq', 'eq')] },
    { ...src, id: 'late', name: 'Later vocal', gainDb: 0, clips: clip('l') }
  ]
  project.music.master = { ...(project.music.master ?? { gainDb: 0 }), inserts: [newInsert('m-eq', 'eq')] }
  project.music.modulators = [
    { id: 'f-kick', name: 'Follower 1', kind: 'follower', bipolar: false, attackSec: 0.01, releaseSec: 0.2, source: { track: 'kick' }, targets: [{ track: 'pad', prop: 'volume', depth: -0.5 }] },
    { id: 'f-late', name: 'Follower 2', kind: 'follower', bipolar: false, attackSec: 0.005, releaseSec: 0.15, source: { track: 'late' }, targets: [{ track: 'pad', prop: 'pan', depth: 0.4 }] },
    { id: 'f-gone', name: 'Follower 3', kind: 'follower', bipolar: false, attackSec: 0.02, releaseSec: 0.3, source: { track: 'gone' }, targets: [{ track: 'pad', prop: 'volume', depth: 0.3 }] }
  ]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

  await app.ev(`document.querySelector('[data-testid="mixer-modulation"]')?.click(); return true`)
  check('Modulation… opens the dialog', await poll(`return !!document.querySelector('${DLG}')`, 5000))
  out.cards = await app.ev(`return [...document.querySelectorAll('${CARD}')].map((c) => {
    const sel = (id) => c.querySelector('[data-testid="' + id + '"]'); const s = sel('mod-follow-source'); const sx = s?.tagName === 'SELECT' ? s : s?.querySelector('select');
    const a = sel('mod-assign'); const ax = a?.tagName === 'SELECT' ? a : a?.querySelector('select');
    return { name: c.querySelector('.mod-name')?.textContent ?? c.getAttribute('aria-label'), text: c.innerText.replace(/\\s+/g, ' ').slice(0, 500),
      listensTo: sx ? sx.options[sx.selectedIndex]?.text : null, sources: sx ? [...sx.options].map((o) => o.text) : null,
      modulate: ax ? [...ax.options].map((o) => o.text) : null, targets: [...c.querySelectorAll('.mod-target-name')].map((t) => t.textContent),
      sliders: [...c.querySelectorAll('.ui-slider')].map((x) => x.innerText.replace(/\\s+/g, ' ')) } })`)
  check('three follower cards', out.cards?.length === 3, out.cards?.map((c) => c.name))
  check('first card listens to Kick, modulates Pad volume', out.cards?.[0]?.listensTo === 'Kick' && out.cards[0].targets.some((t) => /Pad/.test(t)), out.cards?.[0])
  check('removed source shown as "Removed track"', out.cards?.[2]?.listensTo === 'Removed track', out.cards?.[2]?.listensTo)
  // F1: effect display names, never the internal type id; F2: a Kick follower offers no Kick target, a follower of the last
  // track only the master; F3: the "plays before" notice is the shared boxed notice
  const opts = (out.cards ?? []).flatMap((c) => [...(c.modulate ?? []), ...c.targets])
  check('F1 no "highpass" type id in pickers or target names', opts.length > 0 && opts.every((o) => !/highpass/.test(o)) && opts.some((o) => /High pass/.test(o)), opts.filter((o) => / · /.test(o) && o.split(' · ').length > 2))
  check('F2 Kick follower offers no "Kick · " option', (out.cards?.[0]?.modulate ?? []).length > 1 && out.cards[0].modulate.every((o) => !o.startsWith('Kick · ')), out.cards?.[0]?.modulate)
  check('F2 follower of the last track offers only master targets', (out.cards?.[1]?.modulate ?? []).slice(1).every((o) => o.startsWith('Master · ')), out.cards?.[1]?.modulate)
  out.whyBoxed = await app.ev(`const c = document.querySelectorAll('${CARD}')[1]; const n = c?.querySelector('.mod-target [data-testid="mod-target-why"]'); return n ? { text: n.innerText.replace(/\\s+/g, ' '), cls: n.className } : null`)
  check('F3 "plays before" notice is the boxed shared notice', !!out.whyBoxed && /plays before/.test(out.whyBoxed.text), out.whyBoxed)
  out.geometry = await app.ev(`const d = document.querySelector('${DLG}').closest('[role="dialog"]') ?? document.querySelector('${DLG}'); const r = d.getBoundingClientRect(); const l = document.querySelector('${DLG} .mod-list');
    return { dialog: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], win: [innerWidth, innerHeight], outer: [outerWidth, outerHeight], screen: [screen.width, screen.height, screen.availWidth, screen.availHeight], dpr: devicePixelRatio, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, list: l ? { client: l.clientHeight, scroll: l.scrollHeight, clientW: l.clientWidth, scrollW: l.scrollWidth } : null }`)
  check('dialog inside the window, no horizontal overflow', out.geometry?.inside && (!out.geometry.list || out.geometry.list.scrollW <= out.geometry.list.clientW), out.geometry)

  await shot('top-mirage')
  for (const [i, n] of [[1, 'later'], [2, 'removed']]) { await scrollTo(i); await shot(`${n}-mirage`) }
  await scrollTo(0)
  for (const t of THEMES.slice(1)) { await app.ev(look(t)); await shot(`card-${t.id}`) }
  await app.ev(look(THEMES[0]))
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  writeFileSync(path.join(shotsDir, `uireview-mixer-modulation-follower-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED')
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
