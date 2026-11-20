// check: oneoff owner=j1-stage4-footage retire-after=never
// WJ-journey-harness: J1 Musician stage 4 "Import camera footage": a Music project with one recorded MIDI clip gets owned footage
// imported into the SAME project; save, graceful quit, relaunch twice. Checks: music section hash unchanged by the import and by both
// reopens, footage still in the project with the same source path, footage file byte hash unchanged, no crash, no lost data.
// Footage is a generated 2 s test clip (ffmpeg testsrc, deterministic) because no owned camera footage ships in the repo.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/j1-stage4-footage.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-j1s4-'))
const projectFile = path.join(scratch, 'J1 stage4.montage.json')
const footage = path.join(scratch, 'camera-take.mp4')
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const results = []
const timings = {}
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
const t0 = Date.now()
const mark = (k) => { timings[k] = Math.round((Date.now() - t0) / 100) / 10 }
const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',')}}` : JSON.stringify(v)
const hash = (v) => createHash('sha256').update(canon(v)).digest('hex').slice(0, 16)
const fileHash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16)

const gen = spawnSync(ffmpeg, ['-y', '-hide_banner', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', footage], { encoding: 'utf8' })
check('footage fixture generated', gen.status === 0 && existsSync(footage), String(gen.stderr).slice(-200))
const footageHash = existsSync(footage) ? fileHash(footage) : null

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_PICK_MEDIA: footage }
// The session autosave defaults to 60 s (UX-never-lose-work-b); the checks read the autosaved session, so seed the 5 s minimum.
const app = await startFresh({ port: 9433, env, initialSettings: { autosaveSeconds: 5 } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const music = async () => { for (let i = 0; i < 20; i++) { const m = await app.ev(`return (await window.api.getSession())?.project?.music ?? null`).catch(() => null); if (m) return m; await wait(250) } return null }
const media = () => app.ev(`return ((await window.api.getSession())?.project?.media ?? []).map((m) => ({ path: m.path, kind: m.kind }))`).catch(() => [])
const menu = async (top, item) => {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === ${JSON.stringify(top)}); if (!b) throw new Error('no menu ${top}'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  return app.ev(`const b = [...document.querySelectorAll('[role="menuitem"]')].find((e) => (e.textContent || '').trim().startsWith(${JSON.stringify(item)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
}
const sessionFile = () => app.ev(`return (await window.api.getSession())?.filePath ?? null`)
async function reopen(tag, before) {
  await app.restart({ graceful: true })
  check(`${tag}: graceful quit`, app.lastGraceful === true)
  await poll(`return !!document.querySelector('[data-testid="arrangement"]') || !!document.querySelector('[data-testid="mixer-db"]')`, 20000)
  await wait(1500)
  const m = await music()
  const med = await media()
  check(`${tag}: music section identical (canonical hash)`, m && hash(m) === before.hash, { before: before.hash, after: m && hash(m) })
  check(`${tag}: footage still in the project, same source path`, med.length === 1 && med[0].path === footage, med)
  check(`${tag}: footage file bytes unchanged`, fileHash(footage) === footageHash)
  check(`${tag}: reopened project is the saved file`, (await sessionFile()) === projectFile)
}

let before = null
try {
  check('first launch reached Home', await poll(`return !!document.querySelector('[data-hub="new-music"]')`), app.setupLog)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await poll(`return !!document.querySelector('[data-testid="nm-create"]')`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  check('opens in Music Studio', await poll(`return !!document.querySelector('[data-testid="arrangement"]')`))
  await wait(2500)
  // One recorded MIDI clip gives the song real content to preserve.
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(800)
  await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find((x) => !/^Audio/.test(x.textContent)); b?.click(); return true`)
  await app.ev(`return await window.api.audio.midi.selectInputs(['mm-screen-keyboard'])`)
  // The main process arms only when its session copy already holds the MIDI track (autosave follows the editor).
  for (const end = Date.now() + 12000; Date.now() < end;) { const m = await music(); if ((m?.tracks ?? []).some((t) => t.type !== 'audio')) break; await wait(400) }
  await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`)
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  await poll(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`)
  for (const p of [62, 65, 69]) {
    await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'on', note: ${p}, velocity: 100 }])`)
    await wait(250)
    await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'off', note: ${p}, velocity: 0 }])`)
    await wait(100)
  }
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
  await wait(1500)
  let m0 = null
  const hasTake = (m) => (m?.midi?.clips ?? []).some((c) => (c.notes?.length ?? 0) >= 3) // found by its notes, not by position
  for (const end = Date.now() + 20000; Date.now() < end;) { m0 = await music(); if (hasTake(m0)) break; await wait(400) }
  const takeDiag = hasTake(m0) ? undefined : { clips: (m0?.midi?.clips ?? []).map((c) => ({ id: c.id, notes: c.notes?.length })), tracks: (m0?.tracks ?? []).map((t) => t.type), recording: await app.ev(`return (await window.api.audio.rec.status())?.status ?? null`).catch((e) => String(e)), armedPressed: await app.ev(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') ?? null`).catch(() => null), scratch: (() => { try { return readdirSync(process.env.MONTAGE_USER_DATA || os.tmpdir()).filter((f) => /mmrec|take|midi/i.test(f)) } catch { return 'unreadable' } })() }
  check('song has a recorded MIDI clip of 3 notes', hasTake(m0), takeDiag ?? m0?.midi?.clips?.length)
  const musicHash = m0 && hash(m0)
  mark('songReady')

  // Stage 4: import the footage into the same project (Media > Import files…; the file dialog is answered by the test hook).
  // Video import is hidden in the Music Studio by design (media.importFiles needs studio:not-music): go to the Music Video studio first.
  const inCombined = await app.ev(`const t = document.querySelector('[role="radio"][data-studio="combined"]'); if (t) { t.click(); await new Promise((r) => setTimeout(r, 1200)); return true } const p = document.querySelector('.studio-pill button, button.studio-pill, .studio-pill'); if (!p) return false; p.click(); await new Promise((r) => setTimeout(r, 500)); const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => (e.textContent || '').trim().replace(/^[✓●\\s]+/, '').startsWith('Music Video')); if (!it) return false; it.click(); await new Promise((r) => setTimeout(r, 1200)); return true`).catch(() => false)
  check('switched to the Music Video studio for the import', inCombined && /Music Video/.test(await app.ev(`return document.querySelector('.studio-pill')?.textContent ?? ''`)))
  check('Media > Import files… found and used', await menu('Media', 'Import files'), undefined)
  let med = []
  for (const end = Date.now() + 15000; Date.now() < end;) { med = await media(); if (med.length) break; await wait(400) }
  check('footage imported into the same project', med.length === 1 && med[0].path === footage && /video/i.test(String(med[0].kind)), med)
  await wait(1500)
  const m1 = await music()
  check('import did not change the music section', m1 && hash(m1) === musicHash, { before: musicHash, after: m1 && hash(m1) })
  check('footage file bytes unchanged by the import', fileHash(footage) === footageHash)
  mark('imported')

  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  check('project saved', (await poll(`return (await window.api.getSession())?.filePath ?? null`, 20000)) === projectFile && existsSync(projectFile), { projectFile })
  await wait(1500)
  const saved = await music()
  before = { hash: hash(saved) }
  check('saved music section equals the one before the import', before.hash === musicHash, { musicHash, saved: before.hash })
  let onDisk = null
  try { onDisk = JSON.parse(readFileSync(projectFile, 'utf8')) } catch { /* not JSON */ }
  check('saved file holds music and the footage reference', !!onDisk && hash(onDisk.music) === before.hash && (onDisk.media?.length ?? 0) === 1, { media: onDisk?.media?.length })
  mark('saved')

  await reopen('reopen 1', before)
  mark('reopen1')
  await app.shot(path.join(shotsDir, 'j1-stage4-footage-reopened.png'))
  await reopen('reopen 2', before)
  mark('reopen2')
} catch (e) {
  check('journey ran to the end', false, String(e).slice(0, 400))
  await app.shot(path.join(shotsDir, 'j1-stage4-footage-failure.png')).catch(() => {})
} finally {
  await app.stop()
}
writeFileSync(path.join(shotsDir, 'j1-stage4-footage.json'), JSON.stringify({ results, timings, scratch, before }, null, 1))
const failed = results.filter((r) => !r.pass)
console.log('timings (s):', JSON.stringify(timings))
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
