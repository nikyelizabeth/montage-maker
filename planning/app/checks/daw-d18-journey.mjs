// check: oneoff owner=daw-d18-journey retire-after=never
// DAW-D18 checkpoint 1: J1 Musician song journey end to end in the real app (isolated data, real native audio service).
// Interfaces: the project's own default device for MIDI, the service's manual null clock (2 inputs) as the test audio interface.
// Physical interfaces/controllers are NOT covered here and are recorded as untested.
// First launch -> Home "New Music Project" -> MIDI take from the on-screen keyboard input -> two audio inputs armed + recorded ->
// piano-roll edit (Ctrl+A, Arrow Up, Insert) -> mixer edit (volume + pan typed values) -> WAV stems + Mix as WAV -> Save ->
// graceful quit -> relaunch (must open straight into Music Studio, same file, same music section hash, same page, remembered MIDI
// input) -> Mix as FLAC -> quit/relaunch again -> Mix as MP3. No video is created. (One relaunch per format: the save-dialog test
// hook answers with one fixed path per launch, and its extension must match the format.)
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-d18-journey.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-d18-'))
const projectFile = path.join(scratch, 'D18 song.montage.json')
const mixPath = (ext) => path.join(scratch, `D18 mix.${ext}`)
const stemsDir = path.join(scratch, 'stems')
mkdirSync(stemsDir, { recursive: true })
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const results = []
const timings = {}
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
const t0 = Date.now()
const mark = (k) => { timings[k] = Math.round((Date.now() - t0) / 100) / 10 }

// Canonical JSON (sorted keys) so key order never changes a hash.
const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',')}}` : JSON.stringify(v)
const hash = (v) => createHash('sha256').update(canon(v)).digest('hex').slice(0, 16)

function probe(file) {
  const t = String(spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr)
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(t)
  let seconds = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null
  if (seconds === null) {
    const dec = String(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-f', 'null', '-'], { encoding: 'utf8' }).stderr)
    const all = [...dec.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop()
    if (all) seconds = Number(all[1]) * 3600 + Number(all[2]) * 60 + Number(all[3])
  }
  return { container: /Input #0, ([a-z0-9_,]+)/.exec(t)?.[1] ?? null, codec: /Audio: ([a-z0-9_]+)/.exec(t)?.[1] ?? null, seconds, stereo: /Audio:.*(stereo|2 channels)/.test(t) }
}
// Peak level (proves a file is not silent): ffmpeg volumedetect max_volume in dB.
function peakDb(file) {
  const t = String(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)
  const m = /max_volume: (-?[\d.]+|-inf) dB/.exec(t)
  return m ? (m[1] === '-inf' ? -Infinity : Number(m[1])) : null
}
// DAW-D18b: [left, right] peak levels in dB (the pan-law split of a stem).
function channelPeaks(file) {
  return [0, 1].map((c) => {
    const t = String(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-af', `pan=mono|c0=c${c},volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr)
    const m = /max_volume: (-?[\d.]+|-inf) dB/.exec(t)
    return m ? (m[1] === '-inf' ? -Infinity : Number(m[1])) : null
  })
}

// `--protected`: the same journey in a PIN-locked profile with encryption on. Every output must exist only as .mmenc (MMENC2), each
// relaunch needs the PIN, and at the end no plaintext test-input audio may be found in the profile or the output folder.
const PROTECTED = process.argv.includes('--protected')
const PIN = '7391'
const tag = PROTECTED ? '-protected' : ''
const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixPath('wav'), MM_TEST_STEMS_DIR: stemsDir, ...(PROTECTED ? { MM_ENABLE_LOCK: '1' } : {}) }
// The session autosave defaults to 60 s (UX-never-lose-work-b); the checks read the autosaved session, so seed the 5 s minimum.
const app = await startFresh({ port: PROTECTED ? 9432 : 9431, env, initialSettings: { autosaveSeconds: 5 } }) // (fresh.mjs re-reads this env object at every launch)
const isMmenc = (f) => existsSync(f) && readFileSync(f).subarray(0, 6).toString('latin1') === 'MMENC2'
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const click = (sel) => app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)}); el.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const music = async () => { for (let i = 0; i < 20; i++) { const m = await app.ev(`return (await window.api.getSession())?.project?.music ?? null`).catch(() => null); if (m) return m; await wait(250) } return null }
// The autosaved session follows the editor after a short delay: wait until `ok(music)` holds (or time out and return the last one).
const musicWhen = async (ok, ms = 12000) => { let m = null; for (const end = Date.now() + ms; Date.now() < end;) { m = await music(); if (m && ok(m)) return m; await wait(400) } return m }
const setSelect = (testId, v) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); if (!s) throw new Error('no select ${testId}'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${v}'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
const openMixAs = async () => {
  // Wait for the settled state (File menu open with its Export submenu entry); retry the whole open up to 5 times, never skip a step.
  const exportItem = `[...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸'))`
  let menuOpen = false
  for (let attempt = 0; attempt < 5 && !menuOpen; attempt++) {
    await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`).catch(() => false)
    menuOpen = !!(await poll(`return !!(${exportItem})`, 4000))
  }
  if (!menuOpen) throw new Error('File menu did not show the Export entry after 5 attempts')
  await app.ev(`const b = ${exportItem}; b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const open = await poll(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`, 5000)
  // 3511c: the mix window opens in Normal (goal cards); these steps drive the Advanced controls.
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 200)); return true`)
  return open
}
const renderJobs = () => app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').map((x) => x.status)`)
const FINAL = new Set(['done', 'completed', 'succeeded', 'failed', 'cancelled'])
async function render(stems, value) {
  const before = (await renderJobs()).length
  if (!(await openMixAs())) return { error: 'dialog did not open' }
  await setSelect('render-stems', stems ? 'tracks' : 'mix')
  await setSelect('render-bits', value)
  await click('[data-testid="render-start"]')
  await wait(800)
  const dialogError = await app.ev(`return document.querySelector('[data-testid="render-error"]')?.textContent ?? null`)
  const errors = () => app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').slice(${before}).map((x) => x.error ?? null)`)
  for (let i = 0; i < 80; i++) {
    const s = await renderJobs()
    if (s.length > before && s.slice(before).every((x) => FINAL.has(x))) return { jobs: s.slice(before), errors: await errors() }
    if (dialogError && s.length === before) break
    await wait(500)
  }
  return { jobs: ['timeout'], seen: (await renderJobs()).slice(before), errors: await errors(), dialogError }
}
async function mixAs(id, value, re) {
  const file = mixPath(id)
  const r = await render(false, value)
  if (PROTECTED) {
    check(`Mix as ${id.toUpperCase()} (protected): only an encrypted .mmenc output, no plaintext file`, r.jobs?.length === 1 && r.jobs[0] === 'done' && isMmenc(file + '.mmenc') && !existsSync(file), { ...r, enc: existsSync(file + '.mmenc'), plain: existsSync(file) })
    return
  }
  const ok = r.jobs?.length === 1 && r.jobs[0] === 'done' && existsSync(file)
  const p = ok ? probe(file) : null
  const peak = ok ? peakDb(file) : null
  check(`Mix as ${id.toUpperCase()}: right format, stereo, 2 s or longer, not silent`, ok && re.test(`${p.container} ${p.codec}`) && p.stereo && p.seconds >= 1.9 && peak !== null && peak > -60, { ...r, probe: p, peak })
}
const page = () => app.ev(`return document.querySelector('[data-testid^="music-view-"][aria-current="page"]')?.dataset.testid ?? null`)
async function reopenChecks(tag, before) {
  await app.restart({ graceful: true })
  check(`${tag}: graceful quit`, app.lastGraceful === true)
  if (PROTECTED) {
    check(`${tag}: relaunch is locked (no project shown before the PIN)`, !(await app.ev(`return !!document.querySelector('[data-testid="arrangement"]') || !!document.querySelector('[data-testid="mixer-db"]')`)))
    check(`${tag}: unlock with the PIN`, (await app.ev(`return await window.api.security.unlock('primary', '${PIN}')`).catch((e) => ({ error: String(e) })))?.ok)
  }
  const back = await poll(`return !!document.querySelector('[data-testid="arrangement"]') || !!document.querySelector('[data-testid="mixer-db"]')`, 20000)
  check(`${tag}: relaunch opens directly in Music Studio (no Home, no video studio)`, back && !(await app.ev(`return !!document.querySelector('[data-hub="new-music"]')`)), await app.ev(`return document.body.innerText.slice(0, 120)`))
  await wait(1500)
  // The audio service restarts with the app: wait until the transport is enabled (engine ready) before the steps that need the engine.
  await poll(`const b = document.querySelector('[data-testid="transport-play"]'); return !!b && !b.disabled`, 30000)
  const m1 = await music()
  check(`${tag}: reopened music section is identical (canonical hash)`, m1 && hash(m1) === before.hash, { before: before.hash, after: m1 && hash(m1), tracks: m1?.tracks?.length, midi: m1?.midi?.clips?.length, sources: m1?.sources?.length })
  check(`${tag}: reopened project is the saved file`, (await app.ev(`return (await window.api.getSession())?.filePath ?? null`)) === projectFile)
  check(`${tag}: the Music Studio page is restored`, (await page()) === before.page, { before: before.page, after: await page() })
}

let before = null
try {
  // 1. First launch -> New Music Project (Home tile, New Music Project dialog).
  check('first launch reached Home', await poll(`return !!document.querySelector('[data-hub="new-music"]')`), app.setupLog)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  check('New Music Project dialog', await poll(`return !!document.querySelector('[data-testid="nm-create"]')`))
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  check('opens in Music Studio', await poll(`return !!document.querySelector('[data-testid="arrangement"]')`))
  await wait(2500)
  check('autosave interval is the seeded 5 s (session snapshot follows the editor)', (await app.ev(`return (await window.api.getSettings())?.autosaveSeconds ?? null`)) === 5)
  if (PROTECTED) {
    check('profile PIN set', (await app.ev(`return await window.api.security.setPrimary('', 'pin', '${PIN}')`))?.ok)
    check('profile encryption on', (await app.ev(`return await window.api.security.setEncrypted('${PIN}', true)`))?.ok)
    await wait(1500)
  }
  mark('newProject')

  // 2. Instrument + MIDI input: a new MIDI clip makes the instrument track; the on-screen keyboard is the chosen input.
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(800)
  const midiTrack = await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find((x) => !/^Audio/.test(x.textContent)); b?.click(); return b?.textContent ?? null`)
  check('MIDI instrument track selected', !!midiTrack, midiTrack)
  check('on-screen keyboard chosen as MIDI input', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-screen-keyboard'])`))?.ok)
  const clipCount = () => app.ev(`return document.querySelectorAll('[data-testid="midi-clip-select"] option').length`)
  // The main process arms only when ITS session copy already holds a MIDI track (autosave follows the editor after a short delay);
  // the Record button is enabled from the editor state a moment earlier. Wait for the session so the click is not refused.
  await musicWhen((m) => (m.tracks ?? []).some((t) => t.type !== 'audio'))
  const midiBefore = await clipCount()
  const canRec = await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`)
  check('Record MIDI enabled', canRec, canRec ? undefined : await app.ev(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return { label: b?.getAttribute('aria-label'), playDisabled: document.querySelector('[data-testid="transport-play"]')?.disabled }`))
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  const midiStarted = await poll(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`)
  check('MIDI recording started', midiStarted, midiStarted ? undefined : await app.ev(`return { error: document.querySelector('[data-testid="transport-error"]')?.textContent ?? null, disabled: document.querySelector('[data-testid="transport-record-midi"]')?.disabled, label: document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-label') }`))
  for (const p of [60, 64, 67]) {
    await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'on', note: ${p}, velocity: 100 }])`)
    await wait(250)
    await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'off', note: ${p}, velocity: 0 }])`)
    await wait(100)
  }
  await wait(400)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
  check('Stop ends the MIDI take', await poll(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'false'`))
  await wait(800)
  check('MIDI take became one new clip', (await clipCount()) === midiBefore + 1, { midiBefore, after: await clipCount() })
  // The take is found by its notes, not by position: clip order in the model is not part of the contract.
  const recClip = (m) => (m?.midi?.clips ?? []).find((c) => (c.notes?.length ?? 0) >= 3)
  const rec = await musicWhen((m) => !!recClip(m))
  const recordedClipId = recClip(rec)?.id ?? null
  const recorded = recClip(rec)?.notes?.map((n) => n.pitch) ?? []
  check('recorded pitches 60 64 67', recorded.join(' ') === '60 64 67', recorded.length ? recorded : { midiKeys: Object.keys(rec?.midi ?? {}), clips: (rec?.midi?.clips ?? []).map((c) => ({ id: c.id, keys: Object.keys(c), notes: c.notes?.length })), tracks: (rec?.tracks ?? []).map((t) => t.type), optionCount: await clipCount() })
  mark('midiRecorded')

  // 3. Audio interface: the manual null clock with two inputs on the first two audio tracks; 2 x 48000 frames, then Stop.
  const dev = await app.ev(`await window.api.audio.close(); let d, c, a, b, tries = 0; const errs = []; for (const end = Date.now() + 20000; Date.now() < end;) { tries++; d = await window.api.audio.debugNull(2); c = await window.api.audio.rec.configure([[0], [1]]); a = await window.api.audio.rec.track(0, { armed: true }); b = await window.api.audio.rec.track(1, { armed: true }); if (d?.ok && c?.ok && a?.ok && b?.ok) break; errs.push({ d: d?.error, c: c?.error, a: a?.error, b: b?.error }); await new Promise((r) => setTimeout(r, 500)) } const st = await window.api.audio.rec.status().catch((e) => String(e)); return { d: d?.ok, c: c?.ok, a: a?.ok, b: b?.ok, tries, errs: errs.slice(-2), armed: st?.status?.tracks?.map((t) => t.armed) ?? st }`)
  check('test interface opened, two inputs configured and armed', dev.d && dev.c && dev.a && dev.b, dev)
  check('recorder visible', await poll(`return !!document.querySelector('[data-testid="rec-start"]')`))
  await wait(900)
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  check('audio recording started', await poll(`return (await window.api.audio.rec.status())?.status?.recording`))
  const adv = []
  for (let i = 0; i < 2; i++) { adv.push(await app.ev(`return await window.api.audio.debugAdvance(48000)`)); await wait(200) }
  check('manual test clock advanced 2 x 48000 frames', adv.every((a) => a?.ok === true), adv)
  const st = await poll(`const s = await window.api.audio.rec.status(); return s?.status?.tracks?.every((t) => t.recordedFrames === 96000) ? s.status : null`, 5000)
  check('captured exactly 96000 frames per input, none lost or dropped', st && st.sinkDroppedFrames === 0 && st.tracks.every((t) => t.lostFrames === 0), st && { tracks: st.tracks.map((t) => [t.recordedFrames, t.lostFrames]), dropped: st.sinkDroppedFrames })
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click(); return true`)
  const audioClips = await poll(`const c = [...document.querySelectorAll('[data-testid="music-clip"]')]; return c.length >= 2 ? c.map((x) => Number(x.dataset.length)) : null`, 20000)
  check('two audio takes placed, 2 s each (96000 frames)', audioClips?.length === 2 && audioClips.every((n) => n === 96000), audioClips)
  // Give the engine back its normal device (the manual clock only moves on debugAdvance).
  await app.ev(`return await window.api.audio.close()`)
  mark('audioRecorded')

  // 4. Piano-roll edit on the recorded clip: Edit page, Ctrl+A, Arrow Up (transpose +1), Insert (add a note).
  await click('[data-testid="music-view-edit"]')
  await poll(`return !!document.querySelector('[data-testid="piano-scroll"]')`)
  const lastClip = await app.ev(`const s = document.querySelector('[data-testid="midi-clip-select"]'); const v = ${JSON.stringify(recordedClipId)} ?? [...s.options].at(-1).value; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return v`)
  const key = (k, extra = '') => app.ev(`const g = document.querySelector('[data-testid="piano-scroll"]'); g.focus(); g.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true ${extra} })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await key('a', ', ctrlKey: true')
  check('Ctrl+A selects the 3 recorded notes', (await app.ev(`return document.querySelectorAll('[data-testid="piano-scroll"] [data-testid="piano-note"][aria-pressed="true"]').length`)) === 3)
  await key('ArrowUp')
  await key('Insert')
  const pitches = (m) => m?.midi?.clips?.find((c) => c.id === lastClip)?.notes?.map((n) => n.pitch) ?? []
  const edited = pitches(await musicWhen((m) => pitches(m).length === 4))
  check('piano-roll edit: transposed +1 and one note added', edited.length === 4 && [61, 65, 68].every((p) => edited.includes(p)), { edited, error: await app.ev(`return document.querySelector('[data-testid="midi-edit-error"]')?.textContent ?? null`) })
  mark('pianoEdit')

  // 5. Mix: Mix page, first strip volume -6 dB and pan L40 (typed values).
  await click('[data-testid="music-view-mix"]')
  await poll(`return !!document.querySelector('[data-testid="mixer-db"]')`)
  const typed = async (testId, value) => {
    await app.ev(`const s = document.querySelector('[data-testid="mixer-db"]').closest('[data-testid="mixer-strip"]'); const b = s.querySelector('[data-testid="${testId}"]'); if (!b) throw new Error('no ${testId} in the strip'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
    return app.ev(`const i = document.querySelector('[data-testid="${testId}-input"]'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  }
  // The first strip with a dB entry is Audio 1 (tracks: Audio 1, Audio 2, then the MIDI track the new clip made).
  const typedIn = async (stripSel, testId, value) => {
    await app.ev(`const s = document.querySelector(${JSON.stringify(stripSel)}); const b = s?.querySelector('[data-testid="${testId}"]'); if (!b) throw new Error('no ${testId} in the strip'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
    return app.ev(`const i = document.querySelector('[data-testid="${testId}-input"]'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  }
  await typed('mixer-db', '-6')
  await typed('mixer-pan', 'L40')
  const t1 = (await musicWhen((m) => m.tracks?.[0]?.gainDb === -6 && Math.abs((m.tracks?.[0]?.pan ?? 0) + 0.4) < 0.001))?.tracks?.[0]
  check('mixer edit stored: Audio 1 volume -6 dB, pan -0.4', t1?.gainDb === -6 && Math.abs((t1?.pan ?? 0) + 0.4) < 0.001, { name: t1?.name, gainDb: t1?.gainDb, pan: t1?.pan })
  await app.shot(path.join(shotsDir, `daw-d18-journey${tag}-mix.png`))
  mark('mixed')

  // 6. Exports in this launch: WAV stems, then Mix as WAV.
  const sr = await render(true, 'wav24')
  if (PROTECTED) {
    const all = readdirSync(stemsDir).sort()
    check('WAV stems (protected): 3 encrypted .wav.mmenc files, no plaintext stem', sr.jobs?.length === 3 && sr.jobs.every((s) => s === 'done') && all.length === 3 && all.every((n) => n.endsWith('.wav.mmenc') && isMmenc(path.join(stemsDir, n))), { ...sr, all })
  }
  else {
  const stemFiles = readdirSync(stemsDir).filter((n) => n.endsWith('.wav')).sort()
  const stemPeaks = stemFiles.map((n) => peakDb(path.join(stemsDir, n)))
  check('WAV stems: one file per used track (2 audio + 1 MIDI), none silent', sr.jobs?.length === 3 && sr.jobs.every((s) => s === 'done') && stemFiles.length === 3 && stemPeaks.every((p) => p !== null && p > -60), { ...sr, stemFiles, stemPeaks })
  check('stem of the -6 dB track is 6 dB below the other audio stem', stemPeaks.length === 3 && Math.abs(stemPeaks[1] - stemPeaks[0] - 6) < 0.6, stemPeaks)
  }
  // DAW-D18b cp2: the MIDI/instrument strip has its own fader and pan. Keep the first stems as the baseline, set the MIDI strip to
  // -6 dB / R20, render the stems again: the MIDI stem drops 6 dB (constant-power -3 dB law: the L+R power peak is pan independent)
  // and R20 puts more of it on the right.
  const firstDir = path.join(scratch, 'stems-first')
  mkdirSync(firstDir, { recursive: true })
  for (const n of readdirSync(stemsDir)) renameSync(path.join(stemsDir, n), path.join(firstDir, n))
  // Target the strip by track id (the track that holds the recorded clip), not the first strip of a MIDI-like type.
  const midiTrackOfClip = (await music())?.midi?.clips?.find((c) => c.id === recordedClipId)?.trackId
  const midiStrip = midiTrackOfClip ? `[data-testid="mixer-strip"][data-track-id="${midiTrackOfClip}"]` : `[data-testid="mixer-strip"][data-track-type="midi"], [data-testid="mixer-strip"][data-track-type="instrument"], [data-testid="mixer-strip"][data-track-type="drum"]`
  check('MIDI track has a fader strip (fader, dB, pan entry, M/S, lock; no arm, no trim)', await app.ev(`const s = document.querySelector(${JSON.stringify(midiStrip)}); if (!s) return false; const q = (t) => !!s.querySelector('[data-testid="' + t + '"]'); return q('mixer-db') && q('mixer-pan') && q('mixer-mute') && q('mixer-solo') && q('mixer-lock') && !q('mixer-arm') && !q('mixer-trim') && !document.querySelector('[data-testid="mixer-pending-track"]')`))
  await typedIn(midiStrip, 'mixer-db', '-6')
  await typedIn(midiStrip, 'mixer-pan', 'R20')
  const midiId = midiTrackOfClip ?? (await music())?.tracks?.find((t) => t.type !== 'audio')?.id
  const tm = (await musicWhen((m) => { const t = m.tracks?.find((x) => x.id === midiId); return t?.gainDb === -6 && Math.abs((t?.pan ?? 0) - 0.2) < 0.001 }))?.tracks?.find((x) => x.id === midiId)
  check('MIDI strip edit stored: volume -6 dB, pan +0.2 (R20)', tm?.gainDb === -6 && Math.abs((tm?.pan ?? 0) - 0.2) < 0.001, { name: tm?.name, type: tm?.type, gainDb: tm?.gainDb, pan: tm?.pan })
  await app.shot(path.join(shotsDir, `daw-d18b-midi-strip${tag}.png`))
  const sr2 = await render(true, 'wav24')
  if (PROTECTED) {
    const all = readdirSync(stemsDir).sort()
    check('WAV stems after the MIDI strip edit (protected): 3 encrypted .wav.mmenc files', sr2.jobs?.length === 3 && sr2.jobs.every((s) => s === 'done') && all.length === 3 && all.every((n) => n.endsWith('.wav.mmenc') && isMmenc(path.join(stemsDir, n))), { ...sr2, all })
  } else {
    const firstMidi = readdirSync(firstDir).filter((n) => n.endsWith('.wav')).sort()[2]
    const nextMidi = readdirSync(stemsDir).filter((n) => n.endsWith('.wav')).sort()[2]
    const a = firstMidi && channelPeaks(path.join(firstDir, firstMidi)), b = nextMidi && channelPeaks(path.join(stemsDir, nextMidi))
    const power = (p) => 10 * Math.log10(10 ** (p[0] / 10) + 10 ** (p[1] / 10))
    const drop = a && b ? Math.round((power(b) - power(a)) * 100) / 100 : null
    check('MIDI stem drops 6 dB at -6 dB (L+R power peak, +-0.2)', sr2.jobs?.every((s) => s === 'done') && drop !== null && Math.abs(drop + 6) <= 0.2, { first: firstMidi, before: a, after: b, drop })
    check('R20 puts more of the MIDI stem on the right (pan law split)', a && b && Math.abs(a[0] - a[1]) < 0.15 && b[1] > b[0] + 1, { before: a, after: b })
    timings.midiStem = { before: a, after: b, drop }
  }
  mark('midiStrip')
  await mixAs('wav', 'wav24', /wav|pcm/)
  mark('exportedWav')

  // 7. Save (Ctrl+S; the Save As dialog is answered by the test hook), staying on the Mix page.
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  const savedPath = await poll(`return (await window.api.getSession())?.filePath ?? null`, 20000)
  check('project saved', savedPath === projectFile && existsSync(projectFile), { projectFile, savedPath, exists: existsSync(projectFile), notice: await app.ev(`return [...document.querySelectorAll('[role="alert"],[role="status"]')].map((e) => e.textContent).join(' | ').slice(0, 200)`) })
  await wait(1500)
  const m0 = await music()
  let onDisk = null
  try { onDisk = JSON.parse(readFileSync(projectFile, 'utf8')).music } catch { /* an encrypted project file is not JSON */ }
  before = { hash: hash(m0), disk: onDisk && hash(onDisk), tracks: m0.tracks.length, midi: m0.midi?.clips?.length, sources: m0.sources?.length, page: await page() }
  const savedMidi = m0.tracks.find((t) => t.id === midiId) ?? m0.tracks.find((t) => t.type !== 'audio')
  check('saved song holds 2 recorded audio sources, the edited MIDI clip and the mixer values (audio and MIDI strips)', before.sources === 2 && pitches(m0).length === 4 && m0.tracks[0].gainDb === -6 && savedMidi?.gainDb === -6 && Math.abs((savedMidi?.pan ?? 0) - 0.2) < 0.001, { sources: before.sources, midi: pitches(m0), gain: m0.tracks[0].gainDb, midiStrip: savedMidi && [savedMidi.gainDb, savedMidi.pan] })
  if (PROTECTED) check('saved project file (protected profile) is not plaintext JSON', onDisk === null && !readFileSync(projectFile).includes(Buffer.from('"tracks"')), { readable: onDisk !== null })
  else check('saved file holds the same music section as the editor', before.hash === before.disk, { editor: before.hash, disk: before.disk })
  mark('saved')

  // 8. Close and reopen, then Mix as FLAC from the reopened song.
  env.MM_TEST_SAVE_WAV = mixPath('flac')
  await reopenChecks('reopen 1', before)
  const setup1 = await app.ev(`return await window.api.audio.midi.setup()`).catch((e) => ({ error: String(e) }))
  // By design selected MIDI ports are never reopened on their own (MidiInputsSetup); the remembered choice must survive the restart.
  check('reopen 1: MIDI input choice remembered', setup1?.ok && (setup1.saved?.inputs ?? []).includes('mm-screen-keyboard'), { saved: setup1?.saved, error: setup1?.error })
  check('no video was created (no media in the project)', await app.ev(`const p = (await window.api.getSession())?.project; return (p?.media?.length ?? 0) === 0`))
  await app.shot(path.join(shotsDir, `daw-d18-journey${tag}-reopened.png`))
  await mixAs('flac', 'flac24', /flac/)
  mark('reopen1Flac')

  // 9. Close and reopen again, then Mix as MP3.
  env.MM_TEST_SAVE_WAV = mixPath('mp3')
  await reopenChecks('reopen 2', before)
  await mixAs('mp3', 'mp324', /mp3/)
  mark('reopen2Mp3')
} catch (e) {
  check('journey ran to the end', false, String(e).slice(0, 400))
  await app.shot(path.join(shotsDir, `daw-d18-journey${tag}-failure.png`)).catch(() => {})
} finally {
  await app.stop({ keep: true }) // the post-run scan below reads the profile folder; it is removed after the scan
}
{
  // The manual null clock's input signal (as in daw-carry-3e-protected-comp): 8 consecutive stereo float frames from frame 1000.
  const nullInputSample = (n, ch) => (((n * 7 + ch * 13) % 2048) - 1024) / 2048
  // The two inputs are recorded as two mono takes: one marker per input channel (16 consecutive float32 samples).
  const markers = [0, 1].map((ch) => { const b = Buffer.alloc(64); for (let n = 0; n < 16; n++) b.writeFloatLE(nullInputSample(1000 + n, ch), n * 4); return b })
  const walk = (root) => !existsSync(root) ? [] : readdirSync(root,{ withFileTypes: true }).flatMap((e) => { const f = path.join(root, e.name); return e.isSymbolicLink() ? [] : e.isDirectory() ? walk(f) : [f] })
  await wait(1500)
  const files = [...walk(app.data).filter((f) => path.basename(f) !== 'lockfile'), ...walk(scratch)]
  const hits = files.filter((f) => { try { const b = readFileSync(f); return markers.some((m) => b.includes(m)) } catch { return false } })
  if (!PROTECTED && !hits.length) console.log('largest files', files.map((f) => { try { const b = readFileSync(f); return [path.relative(app.data, f), b.length, b.subarray(0, 12).toString('latin1').replace(/[^\x20-\x7e]/g, '.')] } catch { return [f, -1, ''] } }).sort((a, b) => b[1] - a[1]).slice(0, 6))
  // Unprotected run = positive control: the plain take files must contain the marker, so a protected run finding none means something.
  if (PROTECTED) check('no plaintext recorded audio anywhere in the profile or the output folder', hits.length === 0, { scanned: files.length, hits })
  else check('scan control: the unprotected takes do hold the plaintext marker', hits.length > 0, { scanned: files.length, hits: hits.map((f) => path.basename(f)) })
}
await app.stop() // removes the isolated data + work folders (stop({ keep: true }) left them for the scan)
writeFileSync(path.join(shotsDir, `daw-d18-journey${tag}.json`), JSON.stringify({ results, timings, scratch, before }, null, 1))
const failed = results.filter((r) => !r.pass)
console.log('timings (s):', JSON.stringify(timings))
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
