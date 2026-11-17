// check: oneoff owner=r12b-burn-audio-cd retire-after=1.6.13
// R12b-burn-audio-cd: File > Export > Audio CD... in Music Studio. Adds 3 rendered 44.1 kHz/16-bit WAVs + one 48 kHz WAV
// (MM_TEST_CD_TRACKS) -> the live Red Book check shows the 48 kHz error and Write image is disabled; removing it, setting album
// title, UPC, a 1 s gap, a 0.5 s crossfade and an ISRC, then Write image (MM_TEST_CD_OUT) writes + verifies BIN/CUE/PQ/MD5.
// The CD writer list is the real IMAPI2 query (this machine has no optical drive -> "No CD writer found", Burn disabled).
// Shots: error state (Mirage), written state (Mirage/Light/HC) at 1366x768.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-burn-audio-cd.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { wavHeader } = await import('../../../src/shared/audioRender.ts')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
import { writeFileSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-cd-'))
const outDir = path.join(scratch, 'image')
mkdirSync(outDir)
const file = path.join(scratch, 'cd.montage.json')
const out = { shots: [] }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const SIZE = '1366x768'
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

function wav(name, seconds, value, rate = 44100) {
  const samples = Math.round(seconds * rate)
  const pcm = Buffer.alloc(samples * 4)
  for (let i = 0; i < samples; i++) { const v = Math.round(value * Math.sin((2 * Math.PI * 440 * i) / rate)); pcm.writeInt16LE(v, i * 4); pcm.writeInt16LE(v, i * 4 + 2) }
  const f = path.join(scratch, name)
  writeFileSync(f, Buffer.concat([Buffer.from(wavHeader(2, rate, 16, samples)), pcm]))
  return f
}
const tracks = [wav('01 Opening.wav', 6, 8000), wav('02 Drift.wav', 7, 6000), wav('03 Wide 48k.wav', 5, 6000, 48000), wav('04 Closing.wav', 8, 7000)]

// Sets a React-controlled input inside `root` (row index or the dialog) by position.
const setInput = (rowIndex, inputIndex, value) => `const row = ${rowIndex === null ? `document.querySelector('[data-testid="cd-tracks"]').closest('[role="dialog"]')` : `document.querySelectorAll('[data-testid="cd-track"]')[${rowIndex}]`}; const i = row.querySelectorAll('input')[${inputIndex}]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 150)); return i.value`
const state = `const d = document.querySelector('[data-testid="cd-tracks"]').closest('[role="dialog"]'); return { rows: d.querySelectorAll('[data-testid="cd-track"]').length, issues: [...d.querySelectorAll('[data-testid="cd-issues"] li')].map((l) => l.textContent), write: !d.querySelector('[data-testid="cd-write-image"]').disabled, burn: !d.querySelector('[data-testid="cd-burn"]').disabled, image: d.querySelector('[data-testid="cd-image"]')?.textContent ?? null, writeError: d.querySelector('[data-testid="cd-write-error"]')?.textContent ?? null, drive: [...d.querySelectorAll('[data-testid="cd-drive"] option')].map((o) => o.textContent), fits: d.getBoundingClientRect().bottom <= innerHeight + 1 && [...d.querySelectorAll('[data-testid="cd-track"] button[aria-label="Remove track"]')].every((b) => b.getBoundingClientRect().right <= d.getBoundingClientRect().right - 8) && [...d.querySelectorAll('*')].every((e) => !(e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX))) }`

const app = await startFresh({ port: 9436, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_CD_TRACKS: tracks.join('|'), MM_TEST_CD_OUT: outDir, MM_TEST_WINDOW_SIZE: SIZE, MM_TEST_WINDOW_MODE: 'desktop' } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'cd', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  for (let i = 0; i < 6; i++) {
    await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('.studio-pill')?.click(); await new Promise((r) => setTimeout(r, 400)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /^Music( Studio)?$/.test(i.textContent.trim())); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
    await wait(1500)
    if (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`)) break
  }
  // Open through the menu: File > Export > Audio CD...
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.menuItem = await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Audio CD')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.empty = await app.ev(`return document.querySelector('[data-testid="cd-empty"]')?.textContent ?? null`)
  await app.ev(`document.querySelector('[data-testid="cd-add-tracks"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await wait(4000) // the IMAPI2 drive query (PowerShell) answers within a few seconds
  out.withError = await app.ev(state)
  const ef = path.join(shotsDir, `r12b-burn-audio-cd-error-mirage-${SIZE}.png`)
  await app.shot(ef)
  out.shots.push(ef)
  // Remove the 48 kHz track, fill in the album and track details.
  await app.ev(`document.querySelectorAll('[data-testid="cd-track"]')[2].querySelector('button[aria-label="Remove track"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.afterRemove = await app.ev(`const d = document.querySelector('[data-testid="cd-tracks"]')?.closest('[role="dialog"]'); return { dialogs: document.querySelectorAll('[role="dialog"]').length, inputs: d?.querySelectorAll('input').length ?? -1, rows: document.querySelectorAll('[data-testid="cd-track"]').length }`)
  await app.ev(setInput(null, 0, 'Night Drive'))
  await app.ev(setInput(null, 1, 'Mirage Ensemble'))
  await app.ev(setInput(null, 2, '036000291452'))
  await app.ev(setInput(0, 3, 'GB-ABC-26-00001'))
  await app.ev(setInput(1, 1, '1'))
  await app.ev(setInput(2, 2, '0.5'))
  out.ready = await app.ev(state)
  await app.ev(`document.querySelector('[data-testid="cd-write-image"]').click(); await new Promise((r) => setTimeout(r, 3000)); return true`)
  out.written = await app.ev(state)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-burn-audio-cd-written-${t.id}-${SIZE}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
} catch (e) {
  out.error = String(e)
}
await app.stop()

out.files = readdirSync(outDir).sort()
const cue = existsSync(path.join(outDir, 'Album.cue')) ? readFileSync(path.join(outDir, 'Album.cue'), 'utf8') : ''
out.cue = cue
out.pass = {
  menuItem: out.menuItem === true,
  empty: !!out.empty,
  errorShown: out.withError?.rows === 4 && (out.withError?.issues ?? []).some((x) => /Error/.test(x) && /44\.1/.test(x)) && out.withError?.write === false,
  ready: out.ready?.rows === 3 && out.ready?.write === true && !(out.ready?.issues ?? []).some((x) => /^Error/.test(x)),
  written: /Image written and checked: Album\.bin, Album\.cue, Album\.pq\.txt, Album\.md5/.test(out.written?.image ?? ''),
  files: out.files.join('|') === 'Album.bin|Album.cue|Album.md5|Album.pq.txt',
  cue: /CATALOG 0036000291452/.test(cue) && /TITLE "Night Drive"/.test(cue) && /ISRC GBABC2600001/.test(cue) && /TRACK 03 AUDIO/.test(cue),
  noDriveNoBurn: out.written?.burn === false && (out.written?.drive ?? []).length >= 1,
  fits: out.withError?.fits === true && out.written?.fits === true,
  shots: out.shots.length === THEMES.length + 1 && out.shots.every((f) => existsSync(f)),
  noErrors: !out.error && !out.written?.writeError
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
