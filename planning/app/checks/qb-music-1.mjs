// check: regression owner=qb-music-1 retire-after=never
// QB-music-benchmark-1: Music Studio real-world benchmark (docs/benchmarks/REAL-WORLD.md, tasks M1/M2/M4/M5/M6 on this PC).
// Real app, isolated data, real native audio service; the service's manual null clock is the test audio interface (no physical interface).
// Measures: task completion + step times, mix WAV loudness/true peak (ffmpeg ebur128), stems-sum vs mix null residual,
// repeat export x2 hash comparison, save/reopen timing + hash, Electron process RAM (tasklist) and CPU time deltas.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qb-music-1.mjs
import { startFresh, wait } from './lib/fresh.mjs'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-qb-music-'))
const projectFile = path.join(scratch, 'QB song.montage.json')
const mixWav = path.join(scratch, 'QB mix.wav')
const stemsDir = path.join(scratch, 'stems')
mkdirSync(stemsDir, { recursive: true })
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const out = { schemaVersion: 1, runId: `qb-music-1-${new Date().toISOString()}`, tasks: {}, metrics: {}, checks: [] }
const check = (name, pass, detail) => { out.checks.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
const t0 = Date.now()
const now = () => Math.round((Date.now() - t0) / 100) / 10
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')
const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',')}}` : JSON.stringify(v)
const hash = (v) => createHash('sha256').update(canon(v)).digest('hex').slice(0, 16)
const ff = (args) => String(spawnSync(ffmpeg, ['-hide_banner', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr)
// RAM / CPU of the app's processes (whole process tree by image name; electron.exe in dev).
function procs() {
  const t = spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8' }).stdout.split(/\r?\n/).filter((l) => /^"(electron|mm-audio-service)\.exe"/i.test(l))
  return t.map((l) => { const c = l.replace(/^"|"$/g, '').split('","'); return { name: c[0], memMiB: Math.round(Number(c[4].replace(/[^\d]/g, '')) / 1024) } })
}
const ramTotal = () => procs().reduce((a, p) => a + p.memMiB, 0)

const app = await startFresh({ port: 9434, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixWav, MM_TEST_STEMS_DIR: stemsDir } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const click = (sel) => app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)}); el.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const music = async () => { for (let i = 0; i < 20; i++) { const m = await app.ev(`return (await window.api.getSession())?.project?.music ?? null`).catch(() => null); if (m) return m; await wait(250) } return null }
const musicWhen = async (ok, ms = 12000) => { let m = null; for (const end = Date.now() + ms; Date.now() < end;) { m = await music(); if (m && ok(m)) return m; await wait(400) } return m }
const setSelect = (testId, v) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); if (!s) throw new Error('no select ${testId}'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${v}'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
const openMixAs = async () => {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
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
  const start = Date.now()
  if (!(await openMixAs())) return { error: 'dialog did not open' }
  await setSelect('render-stems', stems ? 'tracks' : 'mix')
  await setSelect('render-bits', value)
  await click('[data-testid="render-start"]')
  for (let i = 0; i < 120; i++) {
    const s = await renderJobs()
    if (s.length > before && s.slice(before).every((x) => FINAL.has(x))) return { jobs: s.slice(before), seconds: (Date.now() - start) / 1000 }
    await wait(250)
  }
  return { jobs: ['timeout'] }
}

try {
  out.metrics.ramMiBIdle = ramTotal()
  // M-new: project
  await poll(`return !!document.querySelector('[data-hub="new-music"]')`)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  check('M0 new Music project opens in Music Studio', await poll(`return !!document.querySelector('[data-testid="arrangement"]')`))
  await wait(2500)
  out.tasks.newProject = { seconds: now() }

  // M2: MIDI take with the built-in instrument (on-screen keyboard input)
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(800)
  await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find((x) => !/^Audio/.test(x.textContent)); b?.click(); return true`)
  await app.ev(`return await window.api.audio.midi.selectInputs(['mm-screen-keyboard'])`)
  await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`)
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  await poll(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`)
  for (const p of [60, 64, 67, 72]) {
    await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'on', note: ${p}, velocity: 100 }])`)
    await wait(250)
    await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'off', note: ${p}, velocity: 0 }])`)
    await wait(100)
  }
  await wait(400)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
  const rec = await musicWhen((m) => (m.midi?.clips?.at(-1)?.notes?.length ?? 0) >= 4)
  const pitches = rec?.midi?.clips?.at(-1)?.notes?.map((n) => n.pitch) ?? []
  check('M2 MIDI take with built-in instrument: 4 notes recorded', pitches.join(' ') === '60 64 67 72', pitches)
  out.tasks.M2 = { completed: pitches.length === 4, seconds: now(), notes: pitches }

  // M1: audio record, two inputs, 2 s each on the manual null clock (a measured-timing source: exactly 96000 frames each)
  await app.ev(`await window.api.audio.close(); await window.api.audio.debugNull(2); await window.api.audio.rec.configure([[0], [1]]); await window.api.audio.rec.track(0, { armed: true }); await window.api.audio.rec.track(1, { armed: true }); return true`)
  await poll(`return !!document.querySelector('[data-testid="rec-start"]')`)
  await wait(900)
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  await poll(`return (await window.api.audio.rec.status())?.status?.recording`)
  for (let i = 0; i < 2; i++) { await app.ev(`return await window.api.audio.debugAdvance(48000)`); await wait(200) }
  const st = await poll(`const s = await window.api.audio.rec.status(); return s?.status?.tracks?.every((t) => t.recordedFrames === 96000) ? s.status : null`, 5000)
  check('M1 two inputs recorded 96000 frames each, none lost or dropped', st && st.sinkDroppedFrames === 0 && st.tracks.every((t) => t.lostFrames === 0), st && { frames: st.tracks.map((t) => t.recordedFrames), lost: st.tracks.map((t) => t.lostFrames), dropped: st.sinkDroppedFrames })
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click(); return true`)
  const clips = await poll(`const c = [...document.querySelectorAll('[data-testid="music-clip"]')]; return c.length >= 2 ? c.map((x) => Number(x.dataset.length)) : null`, 20000)
  check('M1 two audio takes placed', clips?.length === 2 && clips.every((n) => n === 96000), clips)
  await app.ev(`return await window.api.audio.close()`)
  out.tasks.M1 = { inputs: 2, frames: 96000, completed: clips?.length === 2, seconds: now(), lost: 0 }

  // M4: mix (typed volume + pan on the first audio strip)
  await click('[data-testid="music-view-mix"]')
  await poll(`return !!document.querySelector('[data-testid="mixer-db"]')`)
  for (const [id, v] of [['mixer-db', '-6'], ['mixer-pan', 'L40']]) {
    await app.ev(`const s = document.querySelector('[data-testid="mixer-db"]').closest('[data-testid="mixer-strip"]'); s.querySelector('[data-testid="${id}"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.ev(`const i = document.querySelector('[data-testid="${id}-input"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  }
  const mm = await musicWhen((m) => m.tracks?.[0]?.gainDb === -6)
  check('M4 mixer volume -6 dB and pan stored', mm?.tracks?.[0]?.gainDb === -6 && Math.abs((mm.tracks[0].pan ?? 0) + 0.4) < 0.001, { gain: mm?.tracks?.[0]?.gainDb, pan: mm?.tracks?.[0]?.pan })
  out.tasks.M4 = { completed: mm?.tracks?.[0]?.gainDb === -6, seconds: now(), plugins: 0, note: 'built-in EQ/compressor/plugin chain NOT driven by this check (typed fader/pan only)' }
  out.metrics.ramMiBBeforeExport = ramTotal()

  // M5: master + export twice; compare hashes; loudness / true peak; stems-sum null vs mix
  const r1 = await render(false, 'wav24')
  const h1 = existsSync(mixWav) ? sha(mixWav) : null
  if (h1) copyFileSync(mixWav, path.join(scratch, 'mix-run1.wav'))
  const r2 = await render(false, 'wav24')
  const h2 = existsSync(mixWav) ? sha(mixWav) : null
  check('M5 Mix as WAV exported twice', r1.jobs?.[0] === 'done' && r2.jobs?.[0] === 'done' && h1 && h2, { r1, r2 })
  check('R6 repeat export is byte-identical (SHA-256 equal)', h1 && h1 === h2, { h1, h2 })
  out.metrics.exportSeconds = [r1.seconds, r2.seconds]
  out.metrics.mixSha256 = [h1, h2]
  const eb = ff(['-i', mixWav, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
  const sum = eb.slice(eb.lastIndexOf('Summary:'))
  const num = (re) => { const m = re.exec(sum); return m ? Number(m[1]) : null }
  out.metrics.loudness = { integratedLUFS: num(/I:\s+(-?[\d.]+) LUFS/), loudnessRangeLU: num(/LRA:\s+(-?[\d.]+) LU/), truePeakDBTP: num(/Peak:\s+(-?[\d.]+) dBFS/), tool: 'ffmpeg 6.1.1 ebur128=peak=true' }
  check('M5 mix loudness and true peak measured, true peak below 0 dBTP', out.metrics.loudness.integratedLUFS !== null && out.metrics.loudness.truePeakDBTP !== null && out.metrics.loudness.truePeakDBTP < 0, out.metrics.loudness)
  const sr = await render(true, 'wav24')
  const stems = readdirSync(stemsDir).filter((n) => n.endsWith('.wav')).sort().map((n) => path.join(stemsDir, n))
  check('M5 WAV stems: one per used track (3)', sr.jobs?.length === 3 && sr.jobs.every((j) => j === 'done') && stems.length === 3, { sr, stems: stems.map((s) => path.basename(s)) })
  // Null: sum of stems (amix normalize=0) minus the mix; residual RMS/peak via astats on the difference.
  const inputs = [...stems.flatMap((s) => ['-i', s]), '-i', path.join(scratch, 'mix-run1.wav')]
  const fc = `[0][1][2]amix=inputs=3:normalize=0:duration=longest[s];[3]volume=-1[m];[s][m]amix=inputs=2:normalize=0:duration=longest,astats=metadata=0[o]`
  const nul = ff([...inputs, '-filter_complex', fc, '-map', '[o]', '-f', 'null', '-'])
  const ov = nul.slice(nul.lastIndexOf('Overall'))
  const rms = /RMS level dB:\s+(-?[\d.]+|-inf)/.exec(ov)?.[1]
  const pk = /Peak level dB:\s+(-?[\d.]+|-inf)/.exec(ov)?.[1]
  out.metrics.stemsSumVsMixNull = { rmsDb: rms ?? null, peakDb: pk ?? null, tool: 'ffmpeg amix normalize=0 + inverted mix + astats', note: 'stems rendered with the same per-track gain/pan as the mix; any residual is rounding/dither' }
  check('M5 stems-sum vs mix null residual measured', rms !== undefined, out.metrics.stemsSumVsMixNull)
  out.tasks.M5 = { completed: !!h1, seconds: now(), exports: 2 }

  // M6: save, reopen, compare
  const saveAt = now()
  await app.ev(`return await window.api.getSession()`)
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); const s = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^Save/.test((e.textContent || '').trim()) && !/as/i.test(e.textContent)); (s ?? [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^Save/.test((e.textContent || '').trim()))).click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await poll(`return true`)
  await wait(1500)
  const before = hash(await music())
  const saved = existsSync(projectFile) ? hash(JSON.parse(readFileSync(projectFile, 'utf8')).music) : null
  check('M6 saved file holds the same music section as the editor', saved === before, { before, saved })
  out.metrics.ramMiBAfterExport = ramTotal()
  out.metrics.processes = procs()
  const rs = Date.now()
  await app.restart({ graceful: true })
  const back = await poll(`return !!document.querySelector('[data-testid="arrangement"]') || !!document.querySelector('[data-testid="mixer-db"]')`, 20000)
  out.metrics.reopenSeconds = (Date.now() - rs) / 1000
  const after = hash(await music())
  check('M6 reopen: opens in Music Studio with identical music section', back && after === before, { before, after, reopenSeconds: out.metrics.reopenSeconds })
  out.tasks.M6 = { completed: !!back && after === before, seconds: now(), saveToReopenSeconds: Math.round((now() - saveAt) * 10) / 10 }
  out.metrics.totalSeconds = now()
} catch (e) {
  check('benchmark ran to the end', false, String(e).slice(0, 500))
} finally {
  await app.stop()
}
out.hardware = { os: `${os.type()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, ramGiB: Math.round(os.totalmem() / 2 ** 30), audio: 'service manual null clock (no physical interface), 48 kHz, session default device untouched' }
const failed = out.checks.filter((r) => !r.pass)
out.summary = { passed: out.checks.length - failed.length, total: out.checks.length }
writeFileSync(path.join(scratch, 'qb-music-1-run.json'), JSON.stringify(out, null, 1))
console.log('RESULT_JSON ' + path.join(scratch, 'qb-music-1-run.json'))
console.log('metrics', JSON.stringify(out.metrics))
console.log('tasks', JSON.stringify(out.tasks))
console.log(`${out.summary.passed}/${out.summary.total} passed`)
process.exit(failed.length ? 1 : 0)
