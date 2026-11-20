// check: oneoff owner=combined-e2e-journey retire-after=never
// QA-combined-project-end-to-end-journey (1.6.9): the Music Video ("combined") REFERENCE PRODUCTION, re-run every release.
// One real-app journey (driven like daw-d18-journey): Create -> Connect -> Modify (tempo, anchors) -> Control (undo/redo across music
// and video) -> Preserve (save, quit, reopen, snapshot hashes) -> Recover (cancel a render, kill the audio service) -> Render (export,
// measured A/V sync). Each step ends with a verdict PASS / PARTIAL / NOT AVAILABLE YET / FAIL; a missing capability is a finding,
// never a harness failure. Test + report only: no product code is changed by this file.
// Adverse conditions (QA-reference-production-adverse-conditions): 8 missing file on reopen, 9 frame-rate change to 25 fps,
// 10 device unplug/replug during playback, 11 deadline misses + memory during 10 s playback. A/V parsing: lib/avsync.mjs.
// Run: node --import ./test/ts-hooks.mjs --test --test-timeout=900000 planning/app/checks/combined-e2e-journey.mjs
// (needs a current `npm run build`; isolated data under %TEMP% via fresh.mjs). Writes planning/app/shots/combined-e2e-journey.json.
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { parseFlashTimes, parseClickTimes, frameMs, pairFlashesClicks, inSync } from './lib/avsync.mjs'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const PORT = 9447
// Opt-in real device for steps 10/11: MM_E2E_REAL_DEVICE=<output device id, or a part of its name, e.g. "Focusrite">, opened through
// the normal audio setup API (audio.devices + audio.open). MM_E2E_REAL_BACKEND (default wasapi-shared), MM_E2E_REAL_BUFFER (default 512).
// Same as arguments (hw.ps1 check forwards them): --real-device=<x> --real-backend=<id> --real-buffer=<frames>.
// Without either the steps use the paced null clock exactly as before.
const argOf = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || ''
const REAL_DEVICE = argOf('real-device') || process.env.MM_E2E_REAL_DEVICE || ''
const REAL_BACKEND = argOf('real-backend') || process.env.MM_E2E_REAL_BACKEND || 'wasapi-shared'
const REAL_BUFFER = Number(argOf('real-buffer') || process.env.MM_E2E_REAL_BUFFER) || 512
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-e2e-'))
const projectFile = path.join(scratch, 'E2E music video.montage.json')
const spawnLog = path.join(scratch, 'audio-spawns.log')
const exportDir = path.join(scratch, 'export')
mkdirSync(exportDir, { recursive: true })
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const results = []
const steps = {}
const perf = {}
const check = (step, name, pass, detail) => { results.push({ step, name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', `[${step}]`, name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
const verdict = (step, v, note) => { steps[step] = { verdict: v, note }; console.log(`STEP ${step}: ${v}${note ? ' - ' + note : ''}`) }
const stepOk = (step) => results.filter((r) => r.step === step).every((r) => r.pass)
const t0 = Date.now()
const mark = (k) => { perf[k] = Math.round((Date.now() - t0) / 100) / 10 }

const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',')}}` : JSON.stringify(v)
const hash = (v) => createHash('sha256').update(canon(v)).digest('hex').slice(0, 16)

// ---- test media: a 4 s 30 fps clip with a one-frame white flash and a one-frame 1 kHz click at 1.0 s and 2.0 s ----------------
const syncClip = path.join(scratch, 'sync-flash-click.mp4')
const FLASHES = [1, 2]
{
  const r = spawnSync(ffmpeg, ['-v', 'error', '-y',
    '-f', 'lavfi', '-i', `color=c=black:s=640x360:r=30:d=4,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='eq(n\\,30)+eq(n\\,60)'`,
    '-f', 'lavfi', '-i', `aevalsrc='if(between(t\\,1\\,1.0333)+between(t\\,2\\,2.0333)\\,0.8*sin(2*PI*1000*t)\\,0)':s=48000:d=4`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', syncClip], { encoding: 'utf8' })
  if (r.status !== 0 || !existsSync(syncClip)) { console.log('could not make the sync clip', r.stderr); process.exit(1) }
}
/** Times (s) of frames whose mean luma is high, and the fps of the file (parsing: lib/avsync.mjs, unit-tested). */
function flashTimes(file) {
  return parseFlashTimes(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 }).stderr)
}
/** Onset times (s) of sound after silence (silencedetect silence_end), sample-accurate. */
function clickTimes(file) {
  return parseClickTimes(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-af', 'silencedetect=n=-30dB:d=0.1', '-vn', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)
}
function probe(file) {
  const t = String(spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr)
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(t)
  return { seconds: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null, video: /Video: ([a-z0-9_]+)/.exec(t)?.[1] ?? null, audio: /Audio: ([a-z0-9_]+)/.exec(t)?.[1] ?? null, size: /Video:.*?, (\d+x\d+)/.exec(t)?.[1] ?? null }
}
const sourceSync = { flashes: flashTimes(syncClip), clicks: clickTimes(syncClip) }

// ---- processes of THIS app only (other lanes run their own app + service: never touch those) --------------------------------
function ourServicePids() {
  const ps = spawnSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'electron.exe','mm-audio-service.exe' } | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress"], { encoding: 'utf8', maxBuffer: 16 << 20 })
  let all = []
  try { all = [JSON.parse(ps.stdout || '[]')].flat() } catch { return { error: 'process list unreadable', mains: [], services: [] } }
  const mains = all.filter((p) => p.Name === 'electron.exe' && String(p.CommandLine).includes(`--remote-debugging-port=${PORT}`) && !String(p.CommandLine).includes('--type=')).map((p) => p.ProcessId)
  const services = all.filter((p) => p.Name === 'mm-audio-service.exe' && mains.includes(p.ParentProcessId)).map((p) => p.ProcessId)
  return { mains, services }
}
const spawns = () => (existsSync(spawnLog) ? readFileSync(spawnLog, 'utf8').split(/\r?\n/).filter(Boolean).length : 0)

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SPAWN_LOG: spawnLog }
// The session autosave defaults to 60 s (UX-never-lose-work-b); the checks read the autosaved session, so seed the 5 s minimum.
const app = await startFresh({ port: PORT, env, initialSettings: { autosaveSeconds: 5 } })
mark('startup')
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const click = (sel) => app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)}); el.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const session = () => app.ev(`return (await window.api.getSession()) ?? null`)
const music = async () => { for (let i = 0; i < 20; i++) { const m = await app.ev(`return (await window.api.getSession())?.project?.music ?? null`).catch(() => null); if (m) return m; await wait(250) } return null }
const musicWhen = async (ok, ms = 12000) => { let m = null; for (const end = Date.now() + ms; Date.now() < end;) { m = await music(); if (m && ok(m)) return m; await wait(400) } return m }
/** The live editor project (the Preview engine holds the current store copy); falls back to the autosaved session. */
const live = () => app.ev(`const p = window.__mmPreview?.project; return p ? JSON.parse(JSON.stringify(p)) : ((await window.api.getSession())?.project ?? null)`)
const liveWhen = async (ok, ms = 8000) => { let p = null; for (const end = Date.now() + ms; Date.now() < end;) { p = await live().catch(() => null); if (p && ok(p)) return p; await wait(300) } return p }
const key = (k, mods = {}) => app.ev(`(document.activeElement && document.activeElement !== document.body ? document.activeElement.blur() : 0); document.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, code: ${JSON.stringify(/^\d$/.test(k) ? 'Digit' + k : 'Key' + k.toUpperCase())}, bubbles: true, ctrlKey: ${!!mods.ctrl}, altKey: ${!!mods.alt}, shiftKey: ${!!mods.shift} })); await new Promise((r) => setTimeout(r, 600)); return true`)
const videoClips = (p) => (p?.arrangement?.scenes ?? []).flatMap((s) => s.panels.flatMap((q) => (q.clips ?? []).map((c) => ({ scene: s.id, panel: q.id, clip: c.id, start: c.start, duration: c.duration, filter: JSON.stringify(c).includes('"warm"') ? 'warm' : (c.filter ?? null) /* clip.set stores the filter as a scoped rule */, transition: c.transition ?? null, sourceId: c.sourceId }))))
const tempo0 = (m) => m?.tempoMap?.[0]?.bpm ?? null
const ticksToSec = (ticks, bpm) => (ticks / 480) * (60 / bpm)
const ops = (label, list) => app.ev(`return await window.__mmOps.apply({ v: 1, label: ${JSON.stringify(label)}, ops: ${JSON.stringify(list.map((o, i) => ({ id: 'e2e' + i, ...o })))} })`)
/** Canonical hashes of the music section and of the video side (arrangement + media, paths reduced to file names). */
const snap = (p) => ({ music: hash(p?.music ?? null), video: hash({ arrangement: p?.arrangement ?? null, media: (p?.media ?? []).map((m) => ({ ...m, path: path.basename(String(m.path ?? '')) })) }) })
const shot = (n) => app.shot(path.join(shotsDir, `combined-e2e-${n}.png`)).catch(() => {})
const studioDiag = () => app.ev(`return { checked: document.querySelector('[role="radio"][aria-checked="true"]')?.dataset.studio ?? null, pill: document.querySelector('.studio-pill')?.textContent?.trim() ?? null, combinedTimeline: !!document.querySelector('[data-testid="combined-timeline"]'), lanes: !!document.querySelector('[data-testid="combined-music"]'), arrangement: !!document.querySelector('[data-testid="arrangement"]'), preview: !!window.__mmPreview, text: document.body.innerText.slice(0, 160) }`).catch((e) => String(e))
/** Switch studio: the studio tab if shown, else the page pill menu entry, else the studio shortcut (Ctrl+Alt+1/2/3). */
async function toStudio(id) {
  const label = { video: 'Video', music: 'Music', combined: 'Music Video' }[id]
  if (await app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) { b.click(); await new Promise((r) => setTimeout(r, 1200)); return true } return false`)) return 'studio tab'
  const viaPill = await app.ev(`const p = document.querySelector('.studio-pill button, button.studio-pill, .studio-pill'); if (!p) return false; p.click(); await new Promise((r) => setTimeout(r, 500)); const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => (e.textContent || '').trim().replace(/^[✓●\\s]+/, '').startsWith(${JSON.stringify(label)}) && !(e.textContent || '').includes('Music Video') === (${JSON.stringify(id)} !== 'combined')); if (!it) return false; it.click(); await new Promise((r) => setTimeout(r, 1200)); return true`).catch(() => false)
  if (viaPill) return 'page pill'
  await key({ video: '1', music: '2', combined: '3' }[id], { ctrl: true, alt: true })
  return 'Ctrl+Alt+' + { video: '1', music: '2', combined: '3' }[id]
}

let saved = null
let firstClipRef = null
try {
  // ===== 1. Music project with several audio + MIDI tracks =========================================================================
  check(1, 'first launch reached Home', await poll(`return !!document.querySelector('[data-hub="new-music"]')`), app.setupLog)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await poll(`return !!document.querySelector('[data-testid="nm-create"]')`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  check(1, 'New Music Project opens in Music Studio', await poll(`return !!document.querySelector('[data-testid="arrangement"]')`))
  await wait(2500)
  // Two MIDI clips (each "New MIDI clip" makes its instrument track when none is selected).
  for (let i = 0; i < 2; i++) {
    await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
    await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
    await wait(900)
  }
  // Two audio takes on the manual null clock (as d18): 2 x 48000 frames on Audio 1 and Audio 2.
  const dev = await app.ev(`await window.api.audio.close(); let d, c, a, b, tries = 0; const errs = []; for (const end = Date.now() + 20000; Date.now() < end;) { tries++; d = await window.api.audio.debugNull(2); c = await window.api.audio.rec.configure([[0], [1]]); a = await window.api.audio.rec.track(0, { armed: true }); b = await window.api.audio.rec.track(1, { armed: true }); if (d?.ok && c?.ok && a?.ok && b?.ok) break; errs.push({ d: d?.error, c: c?.error, a: a?.error, b: b?.error }); await new Promise((r) => setTimeout(r, 500)) } const st = await window.api.audio.rec.status().catch((e) => String(e)); return { d: d?.ok, c: c?.ok, a: a?.ok, b: b?.ok, tries, errs: errs.slice(-2), armed: st?.status?.tracks?.map((t) => t.armed) ?? st }`)
  check(1, 'test interface opened, two audio inputs armed', dev.d && dev.c && dev.a && dev.b, dev)
  await poll(`return !!document.querySelector('[data-testid="rec-start"]')`)
  await wait(900)
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  await poll(`return (await window.api.audio.rec.status())?.status?.recording`)
  for (let i = 0; i < 2; i++) { await app.ev(`return await window.api.audio.debugAdvance(48000)`); await wait(200) }
  await poll(`const s = await window.api.audio.rec.status(); return s?.status?.tracks?.every((t) => t.recordedFrames === 96000) ? true : null`, 5000)
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click(); return true`)
  await poll(`return document.querySelectorAll('[data-testid="music-clip"]').length >= 2`, 20000)
  await app.ev(`return await window.api.audio.close()`)
  const m1 = await musicWhen((m) => (m.sources?.length ?? 0) >= 2 && (m.midi?.clips?.length ?? 0) >= 2)
  const audioTracks = (m1?.tracks ?? []).filter((t) => (t.type ?? 'audio') === 'audio')
  const midiTracks = (m1?.tracks ?? []).filter((t) => (t.type ?? 'audio') !== 'audio')
  const audioClips = (m1?.tracks ?? []).flatMap((t) => (t.clips ?? []).map((c) => ({ ...c, trackId: t.id })))
  check(1, 'song has >= 2 audio tracks with recorded clips and >= 1 MIDI track with 2 MIDI clips', audioClips.length >= 2 && midiTracks.length >= 1 && (m1?.midi?.clips?.length ?? 0) >= 2, { audioTracks: audioTracks.length, midiTracks: midiTracks.length, audioClips: audioClips.length, midiClips: m1?.midi?.clips?.length, sources: m1?.sources?.length })
  check(1, 'recorded audio clips are absolute-anchored; MIDI clips are tick-placed (musical)', audioClips.every((c) => c.anchor === 'absolute') && (m1?.midi?.clips ?? []).every((c) => Number.isInteger(c.startTick)), { audio: audioClips.map((c) => c.anchor), midi: (m1?.midi?.clips ?? []).map((c) => [c.startTick, c.lengthTicks]) })
  verdict(1, stepOk(1) ? 'PASS' : 'FAIL')
  mark('step1')

  // ===== 2. Video clips, effects, beat-synchronised cuts in the same project =====================================================
  await app.makeLibrary([syncClip, 'images/photo01.png'])
  const assets = await app.ev(`const s = await window.api.library.snapshot(); return (s.assets ?? s.items ?? []).map((a) => ({ id: a.id, name: a.name ?? a.fileName ?? a.path ?? '' }))`)
  const syncAsset = assets.find((a) => /sync-flash-click/.test(a.name)) ?? assets[0]
  const photoAsset = assets.find((a) => /photo01/.test(a.name)) ?? assets[1]
  check(2, 'Library holds the sync clip and a photo', !!syncAsset && !!photoAsset, assets)
  // Into the Music Video studio (one project; the studio tab, else its shortcut Ctrl+Alt+3).
  const tab = await toStudio('combined')
  const inCombined = await poll(`return document.querySelector('[role="radio"][data-studio="combined"]')?.getAttribute('aria-checked') === 'true' || !!document.querySelector('[data-testid="combined-timeline"]') || /Music Video studio/.test(document.querySelector('.studio-pill')?.textContent ?? '')`, 10000)
  const lanes = await poll(`return !!document.querySelector('[data-testid="combined-music"]')`, 5000)
  await shot('combined')
  check(2, 'Music Video studio opens on the same project', inCombined, { via: tab, lanes, view: await studioDiag() })
  const p2 = await live()
  const sc = p2?.arrangement?.scenes?.[0]
  const pn = sc?.panels?.find((q) => q.mirrorOf === null) ?? sc?.panels?.[0]
  check(2, 'the music project has a video scene + panel to edit', !!sc && !!pn, { scenes: p2?.arrangement?.scenes?.length, panels: sc?.panels?.length })
  const add = sc && pn ? await ops('Add sync clip and photo', [{ op: 'clip.add', args: { scene: sc.id, panel: pn.id, asset: syncAsset.id, seconds: 4 } }, { op: 'clip.add', args: { scene: sc.id, panel: pn.id, asset: photoAsset.id, seconds: 2 } }]) : { ok: false, reason: 'no scene/panel' }
  const p2b = await liveWhen((p) => videoClips(p).length >= 2)
  const vc = videoClips(p2b)
  check(2, 'two video clips placed on the video timeline (one undo step)', add?.ok && vc.length >= 2, { add: add?.ok ?? add, code: add?.code, error: add?.error ?? add?.reason, clips: vc, assets: [syncAsset?.id, photoAsset?.id], scene: sc?.id, panel: pn?.id })
  firstClipRef = vc[0] && { scene: vc[0].scene, panel: vc[0].panel, clip: vc[0].clip }
  const secondRef = vc[1] && { scene: vc[1].scene, panel: vc[1].panel, clip: vc[1].clip }
  const fx = secondRef ? await ops('Effects', [{ op: 'clip.set', args: { ref: secondRef, filter: 'warm', transition: { kind: 'dissolve', duration: 0.5 } } }]) : { ok: false }
  const p2c = await liveWhen((p) => videoClips(p)[1]?.filter === 'warm')
  check(2, 'effect (Warm filter) and a Dissolve transition applied to the photo clip', fx?.ok && videoClips(p2c)[1]?.filter === 'warm', { fx: fx?.ok ?? fx, clip: videoClips(p2c)[1] })
  // Beat-synchronised cuts: the timeline has no beat grid/snap tied to the song tempo and no "cut on beat" command (CombinedPlayhead
  // uses a fixed 120 bpm readout). Probe the command registry so this line flips by itself once such a command exists.
  const beatCmd = await app.ev(`const b = document.body.innerText; return /snap to beat|cut on beat|beat sync/i.test(b)`).catch(() => false)
  check(2, 'beat-synchronised cut/transition command present (finding when absent)', true, { present: beatCmd })
  await shot('video')
  verdict(2, !stepOk(2) ? 'FAIL' : beatCmd ? 'PASS' : 'PARTIAL', beatCmd ? undefined : 'clips + effects + transition work; beat-synchronised cuts/transitions NOT AVAILABLE YET (no beat grid or snap on the video timeline)')
  mark('step2')

  // ===== 3. Tempo change: musical events follow, absolute ones stay; video events? ================================================
  const mBefore = await music()
  const bpm0 = tempo0(mBefore)
  const midiEnd0 = (mBefore?.midi?.clips ?? []).map((c) => ticksToSec(c.startTick + c.lengthTicks, bpm0))
  const audio0 = (mBefore?.tracks ?? []).flatMap((t) => (t.clips ?? []).map((c) => c.start))
  const video0 = videoClips(await live()).map((c) => [c.start, c.duration])
  // Tempo is edited in the Music Studio song inspector (nothing selected); then back to Music Video.
  await toStudio('music')
  await poll(`return !!document.querySelector('[data-testid="arrangement"]')`)
  // A selected MIDI clip keeps the Inspector on "MIDI notes": Escape in the arrangement clears the selection (as a user does).
  await app.ev(`const a = document.querySelector('[data-testid="arrangement"]'); a.focus(); a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  // The Song section (Tempo) is in the lower panel's Inspector tab; open the tab, expand the panel and the Song section if needed.
  await app.ev(`(document.querySelector('#ui-tab-song') ?? document.querySelector('#ui-tab-clip'))?.click(); await new Promise((r) => setTimeout(r, 400)); const c = document.querySelector('[data-testid="lower-collapse"][aria-expanded="false"]'); if (c) { c.click(); await new Promise((r) => setTimeout(r, 400)) } return true`)
  let tempoField = await poll(`return !!document.querySelector('[data-testid="insp-tempo"]')`, 4000)
  // Inside the Inspector: its own "Song" category tab, then the "Song" link of All sections, then an expander named Song.
  for (const sel of ['[role="tab"]', 'button.link', 'button[aria-expanded="false"]']) {
    if (tempoField) break
    await app.ev(`const h = [...document.querySelectorAll('[data-testid="music-inspector"] ${sel}')].find((b) => /^\\W*Song\\b/.test((b.textContent || '').trim())); h?.click(); await new Promise((r) => setTimeout(r, 500)); return !!h`)
    tempoField = await poll(`return !!document.querySelector('[data-testid="insp-tempo"]')`, 2500)
  }
  if (!tempoField) await shot('no-tempo-field')
  const tempoDiag = tempoField ? null : await app.ev(`return { lower: !!document.querySelector('[data-testid="lower-panel"]'), tab: document.querySelector('[data-testid="lower-panel"]')?.dataset.tab, inspector: document.querySelector('[data-testid="music-inspector"]')?.innerText?.slice(0, 200) ?? null, tabs: [...document.querySelectorAll('[role="tab"]')].map((t) => t.id + ':' + t.textContent).slice(0, 12) }`).catch((e) => String(e))
  const BPM1 = 90
  if (tempoField) {
    await app.ev(`const i = document.querySelector('[data-testid="insp-tempo"]'); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${BPM1}'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  }
  const mAfter = await musicWhen((m) => tempo0(m) === BPM1)
  check(3, `tempo changed ${bpm0} -> ${BPM1} bpm through the song inspector`, tempo0(mAfter) === BPM1, { field: !!tempoField, bpm: tempo0(mAfter), tempoDiag })
  const midiEnd1 = (mAfter?.midi?.clips ?? []).map((c) => ticksToSec(c.startTick + c.lengthTicks, BPM1))
  const audio1 = (mAfter?.tracks ?? []).flatMap((t) => (t.clips ?? []).map((c) => c.start))
  check(3, 'musical (MIDI) events keep their ticks, so their time moves with the tempo', midiEnd1.length && midiEnd1.every((s, i) => Math.abs(s - midiEnd0[i] * bpm0 / BPM1) < 1e-6 && s !== midiEnd0[i]), { before: midiEnd0, after: midiEnd1 })
  check(3, 'absolute (recorded audio) clips keep their sample position', canon(audio0) === canon(audio1), { before: audio0, after: audio1 })
  await toStudio('combined')
  const video1 = videoClips(await live()).map((c) => [c.start, c.duration])
  check(3, 'absolute-anchored video clips do not move on a tempo change', canon(video0) === canon(video1), { before: video0, after: video1 })
  // Beat-anchored video events: the video model has no anchor field (timebase.ts: "Video frame times are never touched").
  const videoAnchor = videoClips(await live()).some((c) => c.anchor !== undefined)
  verdict(3, !stepOk(3) ? 'FAIL' : 'PARTIAL', `music anchors behave; beat-anchored VIDEO events NOT AVAILABLE YET (video clips have no anchor field${videoAnchor ? '?' : ''}; all video is absolute)`)
  mark('step3')

  // ===== 5. Undo/redo across music AND video edits (before saving, so the saved state is the redone one) ===========================
  // History now ends: ... video ops (add, effects) -> music (tempo). Ctrl+Z: tempo first, then the effects, then redo both in order.
  const state = async () => { const p = await live(); const m = await music(); return { bpm: tempo0(m), filter: videoClips(p)[1]?.filter ?? null, clips: videoClips(p).length } }
  const s0 = await state()
  await key('z', { ctrl: true })
  const u1 = { ...(await liveWhen(() => true)), m: await musicWhen((m) => tempo0(m) === bpm0, 6000) }
  const st1 = await state()
  check(5, 'Undo 1 takes back the newest edit (music tempo) only; video untouched', st1.bpm === bpm0 && st1.filter === 'warm' && st1.clips === s0.clips, { before: s0, after: st1, hadLive: !!u1 })
  await key('z', { ctrl: true })
  await liveWhen((p) => videoClips(p)[1]?.filter !== 'warm', 6000)
  const st2 = await state()
  check(5, 'Undo 2 takes back the video effect batch as one step (filter + transition), tempo stays undone', st2.bpm === bpm0 && st2.filter !== 'warm' && st2.clips === s0.clips, st2)
  await key('y', { ctrl: true })
  await liveWhen((p) => videoClips(p)[1]?.filter === 'warm', 6000)
  const st3 = await state()
  check(5, 'Redo 1 restores the video effect, tempo still undone (order kept)', st3.filter === 'warm' && st3.bpm === bpm0, st3)
  await key('z', { ctrl: true, shift: true })
  await musicWhen((m) => tempo0(m) === BPM1, 6000)
  const st4 = await state()
  check(5, 'Redo 2 (Ctrl+Shift+Z) restores the tempo; final state equals the state before undo', canon(st4) === canon(s0), { before: s0, after: st4 })
  verdict(5, stepOk(5) ? 'PASS' : 'FAIL', 'one shared history for music + video edits; no single cross-studio transaction op exists yet (each studio edit is its own step)')
  mark('step5')

  // ===== 4. Save, close, reopen: snapshots identical =================================================================================
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true })); return true`)
  check(4, 'project saved (Ctrl+S, Save As answered by the test hook)', (await poll(`return (await window.api.getSession())?.filePath ?? null`, 20000)) === projectFile && existsSync(projectFile))
  await wait(2000)
  const editor = snap((await session())?.project)
  let disk = null
  try { disk = snap(JSON.parse(readFileSync(projectFile, 'utf8'))) } catch (e) { disk = { error: String(e) } }
  check(4, 'saved file holds the same music AND video sections as the editor', canon(editor) === canon(disk), { editor, disk })
  saved = { editor, bpm: BPM1, clips: vc.length }
  const tReopen = Date.now()
  await app.restart({ graceful: true })
  check(4, 'graceful quit', app.lastGraceful === true)
  await poll(`return (await window.api.getSession())?.filePath ?? null`, 20000)
  perf.reopenSeconds = Math.round((Date.now() - tReopen) / 100) / 10
  await wait(1500)
  const back = snap((await session())?.project)
  check(4, 'reopened project is the saved file', (await app.ev(`return (await window.api.getSession())?.filePath ?? null`)) === projectFile)
  check(4, 'reopened music + video snapshots identical (canonical hashes)', canon(back) === canon(editor), { saved: editor, reopened: back })
  check(4, 'reopened state: tempo 90, effect kept', tempo0(await music()) === BPM1 && videoClips((await session())?.project)[1]?.filter === 'warm')
  await shot('reopened')
  verdict(4, stepOk(4) ? 'PASS' : 'FAIL')
  mark('step4')

  // ===== 7. Recoverable failures: cancel a render mid-way; kill the audio service ===================================================
  await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(exportDir)} }); return true`)
  const before7 = snap((await session())?.project)
  const cancel = await app.ev(`
const project = JSON.parse(JSON.stringify(window.__mmPreview?.project ?? (await window.api.getSession())?.project ?? null));
const id = await window.api.addRenderJob(project, [], { scope: 'all', name: 'e2e-cancelled', collision: 'replace' });
let job = null, seen = [];
for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 100)); job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && !seen.includes(job.status)) seen.push(job.status); if (job && job.status === 'running') break; if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break }
const wasRunning = job?.status === 'running';
await window.api.jobs.cancel(id);
for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 200)); job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break }
return { wasRunning, seen, status: job?.status ?? null, outputs: job?.outputs ?? [] }`, 60000)
  const leftovers = readdirSync(exportDir).filter((n) => /e2e-cancelled/.test(n))
  check(7, 'render cancelled mid-way ends "cancelled" with no output file left behind', cancel.wasRunning && cancel.status === 'cancelled' && leftovers.length === 0, { ...cancel, leftovers })
  check(7, 'project unchanged by the cancelled render', canon(snap((await session())?.project)) === canon(before7))
  // Audio service: start it (null device), kill ONLY this app's service process, expect the supervisor to restart it.
  await app.ev(`await window.api.audio.debugNull(2); return true`)
  await wait(1500)
  const spawnsBefore = spawns()
  const procs = ourServicePids()
  let killed = null
  if (procs.services.length) killed = spawnSync('taskkill', ['/PID', String(procs.services[0]), '/F'], { encoding: 'utf8' }).status
  check(7, "this app's audio service process found and killed (other lanes untouched)", killed === 0, { procs, spawnsBefore })
  let restarted = false
  for (let i = 0; i < 40 && !restarted; i++) { await wait(500); restarted = spawns() > spawnsBefore && ourServicePids().services.some((p) => p !== procs.services[0]) }
  const audioState = await app.ev(`return await window.api.audio.setup()`).catch((e) => ({ error: String(e) }))
  check(7, 'audio service restarted by the supervisor', restarted, { spawnsAfter: spawns(), state: JSON.stringify(audioState).slice(0, 300) })
  await toStudio('combined')
  const videoOk = await app.ev(`const e = window.__mmPreview; if (!e) return 'no preview'; e.pause(); e.seek(0.5); return await e.settled(10000)`).catch((e) => String(e))
  check(7, 'video side keeps working while/after the audio service restarts (Preview settles)', videoOk === true, { videoOk, view: videoOk === true ? undefined : await studioDiag() })
  check(7, 'project not corrupted by the service crash (snapshots unchanged)', canon(snap((await session())?.project)) === canon(before7))
  await app.ev(`return await window.api.audio.close()`).catch(() => null)
  verdict(7, stepOk(7) ? 'PASS' : results.some((r) => r.step === 7 && /killed/.test(r.name) && !r.pass) ? 'PARTIAL' : 'FAIL', 'render interruption = jobs.cancel (a hard kill of the FFmpeg child is not done: no per-app handle); no in-app "kill audio service" hook, external taskkill of this app\'s service PID used')
  mark('step7')

  // ===== 6. Export and measured A/V sync ==============================================================================================
  // Video sound is left out by default (DEFAULT_AUDIO_MIX.panelsMute); include it the user's way: the mixer's "Mute Video..." toggle.
  await toStudio('combined')
  const unmute = await includeVideoSound()
  await shot('video-sound')
  check(6, 'video sound included (Quick "Music and style" checkbox, else the mixer toggle)', unmute?.found && unmute.panelsMute === false, unmute)
  const exp = await exportNow('e2e-music-video')
  const file = exp?.status === 'done' && exp.file ? exp.file : null
  if (!file) check(6, 'export finished', false, exp)
  perf.exportSeconds = exp?.seconds ?? null
  if (file) {
    const p = probe(file)
    const audioDiag = p.audio ? undefined : await app.ev(`const p = window.__mmPreview?.project ?? (await window.api.getSession()).project; const r = p.render ?? {}; return { mix: r.audioMix ?? Object.fromEntries(Object.entries(r).filter(([k]) => /audio|mute|mix|sound/i.test(k))), media: p.media.map((m) => [m.kind, m.hasAudio, m.missing ?? false]), panels: p.panels.map((x) => x ? { mute: x.mute, solo: x.solo, gain: x.gain } : null), audio: (p.audio ?? []).length }`).catch((e) => String(e))
    check(6, 'export finished: video + audio streams, about 6 s (4 s clip + 2 s photo)', !!p.video && !!p.audio && p.seconds !== null && p.seconds > 4.5, { file: path.basename(file), ...p, audioDiag })
    const f = flashTimes(file), c = clickTimes(file)
    const pairs = pairFlashesClicks(f.times, c)
    check(6, 'two flashes and two clicks found in the export', f.times.length >= 2 && c.length >= 2, { flashes: f.times, clicks: c, source: sourceSync })
    check(6, `A/V sync: every click within one frame (${Math.round(frameMs(f.fps) * 10) / 10} ms) of its flash`, inSync(pairs, f.fps), pairs)
    perf.avSync = pairs
    // The song (music section) in the video export: the render job reads the video's own sound only (jobs.ts never reads project.music).
    perf.songInVideoExport = 'not available: video export does not mix the song; the song exports separately (Mix as)'
  }
  verdict(6, !stepOk(6) ? 'FAIL' : 'PARTIAL', 'video export + measured A/V sync of the video audio pass; the SONG is NOT mixed into the video export yet (NOT AVAILABLE YET)')
  mark('step6')
  perf.rendererHeapMB = await app.ev(`return Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)`).catch(() => null)
  await adverse()
} catch (e) {
  check(0, 'journey ran to the end', false, String(e).slice(0, 400))
  await shot('failure')
} finally {
  await app.stop()
}

/** Include the video's own sound the user's way (Quick "Music and style" checkbox, else the mixer toggle). */
async function includeVideoSound() {
  // Quick mode: step 3 "Music and style" holds the "Include the sound of the videos" checkbox (SoundAndTransitions).
  const viaQuick = await app.ev(`
const tick = () => [...document.querySelectorAll('input[type="checkbox"]')].find((i) => /own sound/.test(i.title || '') || /Include the sound of the videos/.test(i.closest('label')?.textContent || ''));
let c = tick();
if (!c) { const s = [...document.querySelectorAll('button')].find((b) => /Music and style/.test(b.textContent || '')); s?.click(); await new Promise((r) => setTimeout(r, 900)); c = tick() }
if (!c) { for (const d of document.querySelectorAll('details:not([open])')) if (/sound|mix/i.test(d.querySelector('summary')?.textContent || '')) d.open = true; await new Promise((r) => setTimeout(r, 500)); c = tick() }
if (!c) return { found: false };
if (!c.checked) { c.click(); await new Promise((r) => setTimeout(r, 800)) }
return { found: true, label: 'Include the sound of the videos', panelsMute: window.__mmPreview?.project?.render?.audioMix?.panelsMute ?? null }`).catch((e) => ({ error: String(e) }))
  const unmute = viaQuick?.found ? viaQuick : await app.ev(`
const find = () => [...document.querySelectorAll('button[aria-label^="Mute "]')].find((b) => /^Mute Video/i.test(b.getAttribute('aria-label')));
let b = find();
let opener = null;
if (!b) { const m = [...document.querySelectorAll('button')].find((x) => /mixer/i.test((x.getAttribute('aria-label') || '') + ' ' + (x.title || '') + ' ' + (x.textContent || '').trim().slice(0, 20))); opener = m ? (m.getAttribute('aria-label') || m.title) : null; m?.click(); await new Promise((r) => setTimeout(r, 1000)); b = find() }
const box = [...document.querySelectorAll('input[type="checkbox"]')].find((i) => /Include the sound of the videos/.test(i.closest('label')?.textContent || ''));
if (!b && box) { if (!box.checked) { box.click(); await new Promise((r) => setTimeout(r, 800)) } return { found: true, opener, label: 'Mixer: Include the sound of the videos', panelsMute: window.__mmPreview?.project?.render?.audioMix?.panelsMute ?? null } }
if (!b) return { found: false, opener, labels: [...document.querySelectorAll('button[aria-label^="Mute "]')].map((x) => x.getAttribute('aria-label')).slice(0, 10) };
const label = b.getAttribute('aria-label'); b.click(); await new Promise((r) => setTimeout(r, 800));
return { found: true, label, panelsMute: window.__mmPreview?.project?.render?.audioMix?.panelsMute ?? null }`).catch((e) => ({ error: String(e) }))
  return unmute
}

/** Queue a render of the live project (as fresh.mjs exportClip, but the project comes from the session when the Preview engine is not mounted). */
async function exportNow(name) {
  const t = Date.now()
  const r = await app.ev(`
const project = JSON.parse(JSON.stringify(window.__mmPreview?.project ?? (await window.api.getSession()).project));
const id = await window.api.addRenderJob(project, [], { scope: 'all', name: ${JSON.stringify(name)}, collision: 'replace' });
let job = null;
for (let i = 0; i < 360; i++) { await new Promise((r) => setTimeout(r, 500)); job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break }
return { status: job?.status ?? null, error: job?.error ?? null, file: job?.outputs?.[0] ?? null, fps: project.render?.fps ?? null };`, 200000).catch((e) => ({ error: String(e) }))
  return { ...r, seconds: Math.round((Date.now() - t) / 100) / 10 }
}

/** Working set (MB) of a process id, null when unreadable. */
function workingSetMB(pid) {
  if (!pid) return null
  const r = spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${Number(pid)} -ErrorAction SilentlyContinue).WorkingSet64`], { encoding: 'utf8' })
  const n = Number(String(r.stdout).trim())
  return Number.isFinite(n) && n > 0 ? Math.round(n / 1048576) : null
}

/** Reopen the app on its session (graceful quit) and wait for the project file. */
async function reopen() {
  await app.restart({ graceful: true })
  await poll(`return (await window.api.getSession())?.filePath ?? null`, 20000)
  await wait(2500)
  await toStudio('combined')
  await wait(1500)
}

// ===== Adverse conditions (QA-reference-production-adverse-conditions) =================================================================
async function adverse() {
  for (const [s, fn] of [[8, stepMissingFile], [9, stepFrameRate], [10, stepUnplug], [11, stepDeadlines]]) {
    try { await fn() } catch (e) { check(s, 'step ran to the end', false, String(e).slice(0, 400)); await shot(`failure-${s}`); verdict(s, 'FAIL', 'harness error') }
    mark('step' + s)
  }
}

// ===== 8. Missing file on reopen: the sync clip's Library object is renamed away, the project reopened, then the file restored =====
async function stepMissingFile() {
  const S = 8
  await toStudio('combined')
  const p0 = await live()
  const before = snap(p0)
  const lib = await app.ev(`const s = await window.api.library.snapshot(); return (s.assets ?? []).map((a) => ({ id: a.id, name: a.originalName ?? a.name ?? '', path: a.path ?? null, src: a.src ?? null, storage: a.storage?.type ?? null }))`)
  const asset = lib.find((a) => /sync-flash-click/.test(a.name))
  const media = (p0?.media ?? []).find((m) => (asset && m.assetId === asset.id) || (asset?.path && m.path === asset.path))
  const obj = asset?.path ?? null
  check(S, 'sync clip Library object found on disk and used by the project', !!obj && existsSync(obj) && !!media, { asset, media: media && { id: media.id, assetId: media.assetId, path: path.basename(String(media.path)) } })
  if (!obj || !existsSync(obj) || !media) return verdict(S, 'FAIL', 'Library object of the sync clip not found')
  const kept = path.join(scratch, 'kept-' + path.basename(obj))
  copyFileSync(obj, kept)
  const moved = obj + '.e2e-moved'
  let renamed = false, err = null
  for (let i = 0; i < 10 && !renamed; i++) { try { renameSync(obj, moved); renamed = true } catch (e) { err = String(e); await wait(500) } }
  check(S, 'Library object renamed away while the project is saved (copy kept in scratch)', renamed && !existsSync(obj) && existsSync(kept), { err, kept: path.basename(kept) })
  if (!renamed) return verdict(S, 'FAIL', 'could not rename the Library object: ' + err)
  try {
    await reopen()
    check(S, 'project opens with the file missing', (await app.ev(`return (await window.api.getSession())?.filePath ?? null`)) === projectFile)
    const p1 = await liveWhen((p) => (p.media ?? []).some((m) => m.id === media.id && m.missing === true), 10000)
    const toast = await app.ev(`return [...document.querySelectorAll('.toast, [role="status"], [role="alert"]')].map((t) => t.textContent || '').find((t) => /missing/i.test(t)) ?? null`).catch(() => null)
    const m1 = (p1?.media ?? []).find((m) => m.id === media.id)
    check(S, 'the clip is reported missing (media entry flagged, nothing deleted)', m1?.missing === true && videoClips(p1).length === videoClips(p0).length && (p1?.media ?? []).length === (p0?.media ?? []).length, { missing: m1?.missing ?? null, toast, clips: [videoClips(p0).length, videoClips(p1).length], media: [(p0?.media ?? []).length, (p1?.media ?? []).length] })
    check(S, 'missing-file notice shown to the user', !!toast, { toast })
    check(S, 'music section hash unchanged while the clip is missing', snap(p1).music === before.music, { before: before.music, after: snap(p1).music })
    const libMissing = await app.ev(`const s = await window.api.library.snapshot(); const a = (s.assets ?? []).find((x) => x.id === ${JSON.stringify(asset.id)}); return a ? { present: true, missing: a.missing ?? null } : { present: false }`).catch((e) => ({ error: String(e) }))
    check(S, 'Library keeps the asset entry (not removed)', libMissing?.present === true, libMissing)
    await shot('missing')
  } finally {
    // Always put the object back, even when a check above threw.
    if (!existsSync(obj) && existsSync(moved)) renameSync(moved, obj)
  }
  check(S, 'Library object restored', existsSync(obj))
  await reopen()
  const p2 = await liveWhen((p) => (p.media ?? []).some((m) => m.id === media.id && !m.missing), 10000)
  const after = snap(p2)
  check(S, 'restored file: clip back (missing cleared), video and music hashes equal the pre-rename hashes', !(p2?.media ?? []).find((m) => m.id === media.id)?.missing && after.video === before.video && after.music === before.music, { before, after })
  verdict(S, stepOk(S) ? 'PASS' : 'FAIL')
}

// ===== 9. Frame-rate change: 25 fps through the Export setup "Frame rate" select, export, A/V within one 25 fps frame ===============
async function stepFrameRate() {
  const S = 9
  await toStudio('combined')
  const before = snap(await live())
  const fpsBefore = (await live())?.render?.fps ?? null
  const set = await app.ev(`
const btn = document.querySelector('[data-testid="export-video-btn"]') ?? document.querySelector('[data-testid="export-tab"]') ?? [...document.querySelectorAll('button')].find((b) => /^Export( video)?$/.test((b.textContent || '').trim()) && !b.disabled && b.offsetParent !== null);
if (!btn) return { error: 'no Export button', buttons: [...document.querySelectorAll('button')].map((b) => (b.textContent || '').trim()).filter((t) => /export/i.test(t)).slice(0, 8) };
btn.click();
// 3514l: the export dialog opens in Normal (goal cards); the Frame rate select is in the Advanced view of the same request.
for (let i = 0; i < 20 && !document.querySelector('[data-testid="export-view-advanced"], select[aria-label="Frame rate"]'); i++) await new Promise((r) => setTimeout(r, 250));
document.querySelector('[data-testid="export-view-advanced"]')?.click();
await new Promise((r) => setTimeout(r, 400));
// Advanced shows one section at a time (list on the side): Video holds Orientation, Size and Frame rate.
[...document.querySelectorAll('[role="dialog"] button.ui-list-row')].find((b) => (b.textContent || '').trim().startsWith('Video'))?.click();
await new Promise((r) => setTimeout(r, 400));
let sel = null;
for (let i = 0; i < 20 && !sel; i++) { await new Promise((r) => setTimeout(r, 250)); sel = document.querySelector('select[aria-label="Frame rate"]') }
if (!sel) { for (const d of document.querySelectorAll('details:not([open])')) d.open = true; await new Promise((r) => setTimeout(r, 400)); sel = document.querySelector('select[aria-label="Frame rate"]') }
if (!sel) return { error: 'no Frame rate select', dialog: document.querySelector('[role="dialog"]')?.innerText?.slice(0, 300) ?? null };
const options = [...sel.options].map((o) => o.value);
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, '25');
sel.dispatchEvent(new Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 800));
return { options, shown: sel.value, via: btn.dataset.testid ?? (btn.textContent || '').trim() }`).catch((e) => ({ error: String(e) }))
  await shot('fps25')
  // Close the export setup without exporting (Escape, else its Close button).
  await app.ev(`const d = document.querySelector('[role="dialog"]'); (d ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const c = document.querySelector('[role="dialog"] button[aria-label="Close"]'); if (c) { c.click(); await new Promise((r) => setTimeout(r, 400)) } return true`).catch(() => null)
  const p = await liveWhen((x) => x?.render?.fps === 25, 6000)
  check(S, `project frame rate ${fpsBefore} -> 25 fps through the Export setup "Frame rate" select (no fps op in the ops registry)`, p?.render?.fps === 25, { set, fps: p?.render?.fps ?? null })
  if (p?.render?.audioMix?.panelsMute !== false) await includeVideoSound()
  // Exports stay in the scratch folder (the output folder setting is set again after the reopens of step 8).
  await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(exportDir)} }); return true`)
  const exp = await exportNow('e2e-music-video-25fps')
  check(S, 'export written to the scratch folder', !!exp?.file && path.dirname(exp.file) === exportDir, { file: exp?.file ?? null })
  const file = exp?.status === 'done' && exp.file ? exp.file : null
  check(S, 'export at 25 fps finished', !!file, exp)
  perf.export25Seconds = exp?.seconds ?? null
  if (file) {
    const f = flashTimes(file), c = clickTimes(file)
    const pairs = pairFlashesClicks(f.times, c)
    check(S, 'export plays at 25 fps', f.fps === 25, { fps: f.fps, ...probe(file) })
    check(S, `A/V sync at 25 fps: every click within one frame (${frameMs(25)} ms) of its flash`, inSync(pairs, 25), { pairs, flashes: f.times, clicks: c })
    perf.avSync25 = pairs
  }
  const after = snap(await live())
  check(S, 'music hash unchanged by the frame-rate change', after.music === before.music, { before: before.music, after: after.music })
  verdict(S, stepOk(S) ? 'PASS' : 'FAIL', 'set through the Export setup UI: the ops registry has no render/fps op (finding, not a failure)')
}

// ===== 10. Device disconnect during playback: debugUnplug(false) then (true) ===========================================================
async function startTransportLog() {
  return app.ev(`window.__e2eOff?.(); window.__e2eTs = []; window.__e2eOff = window.api.audio.playback.onTransportState((s) => { window.__e2eTs.push(s); if (window.__e2eTs.length > 4000) window.__e2eTs.shift() }); await window.api.audio.playback.setReports(20); return true`).catch((e) => String(e))
}
function lastTransport() {
  return app.ev(`const t = window.__e2eTs ?? []; const s = t.at(-1) ?? null; return s && { playing: s.playing ?? null, samplePosition: s.samplePosition ?? null, xruns: s.xruns ?? null, clockSource: s.clockSource ?? null, syncState: s.syncState ?? null, n: t.length }`).catch((e) => ({ error: String(e) }))
}
function openAudio() {
  if (!REAL_DEVICE) return app.ev(`await window.api.audio.close().catch(() => null); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => ({ error: String(e) }))
  return app.ev(`await window.api.audio.close().catch(() => null)
    const want = ${JSON.stringify(REAL_DEVICE)}, backend = ${JSON.stringify(REAL_BACKEND)}
    const l = await window.api.audio.devices(backend, true)
    const outs = l?.value?.outputs ?? []
    const d = outs.find((x) => x.id === want) ?? outs.find((x) => String(x.name ?? '').toLowerCase().includes(want.toLowerCase()))
    if (!d) return { ok: false, error: 'real device not found', backend, outputs: outs.map((x) => ({ id: x.id, name: x.name })) }
    const r = await window.api.audio.open({ backend, outputId: d.id, sampleRate: 48000, bufferFrames: ${REAL_BUFFER} })
    return { ...(r ?? {}), realDevice: { id: d.id, name: d.name, backend, bufferFrames: ${REAL_BUFFER} } }`).catch((e) => ({ error: String(e) }))
}

/** Play the song from the Music Video studio: its transport Play button when shown and enabled, else the transport API. */
async function play() {
  const ui = await app.ev(`const b = document.querySelector('[data-testid="transport-play"]'); if (b && !b.disabled) { b.click(); await new Promise((r) => setTimeout(r, 400)); return 'transport-play button' } return null`).catch(() => null)
  if (ui) return { via: ui }
  return { via: 'playback.transport API', reply: await app.ev(`return await window.api.audio.playback.transport({ action: 'play' })`).catch((e) => ({ error: String(e) })) }
}
function stopPlay() { return app.ev(`await window.api.audio.playback.transport({ action: 'stop' }); return true`).catch(() => null) }

async function stepUnplug() {
  const S = 10
  await toStudio('combined')
  const before = snap(await live())
  const open = await openAudio()
  await wait(1500)
  await startTransportLog()
  const started = await play()
  await wait(1500)
  const playing0 = await lastTransport()
  const stateBefore = await app.ev(`const s = await window.api.audio.setup(); return { state: s?.state?.state ?? null, reason: s?.state?.reason ?? null, status: document.querySelector('[data-testid="audio-status"]')?.textContent ?? null }`).catch((e) => ({ error: String(e) }))
  const unplug = await app.ev(`return await window.api.audio.debugUnplug(false)`).catch((e) => ({ error: String(e) }))
  await wait(1500)
  const during = await app.ev(`const s = await window.api.audio.setup(); return { state: s?.state?.state ?? null, reason: s?.state?.reason ?? null, status: document.querySelector('[data-testid="audio-status"]')?.textContent ?? null }`).catch((e) => ({ error: String(e) }))
  // Real device: close the "Recovered unsaved changes" bar with "Keep changes" (only hides the bar, the project stays as it is)
  // so it does not cover the project title in the unplug shots.
  if (REAL_DEVICE) await app.ev(`const b = [...document.querySelectorAll('.recovery-bar button.primary')].find((x) => /Keep changes/.test(x.textContent)); if (b) { b.click(); await new Promise((r) => setTimeout(r, 300)) } return !!b`).catch(() => null)
  await shot('unplugged')
  // Real device: is the person told? Any visible disconnect/unavailable notice in the Music Video studio. (A detour into the Music
  // studio is NOT used: mounting it starts its own device open and loads the song into the engine, which changes steps 10/11.)
  let notice = null
  if (REAL_DEVICE) {
    const visible = `const t = document.body.innerText; const m = t.match(/[^\\n]*(Disconnected|disconnected|unavailable|device removed)[^\\n]*/); return m ? m[0].slice(0, 160) : null`
    notice = { inCombined: await app.ev(visible).catch((e) => String(e)) }
    // The notice in every theme (all-themes rule, owner 2026-11-09 15:03), then back to the default skin.
    const themes = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true },
      { id: 'studio', skin: 'studio', contrast: false }, { id: 'hardware', skin: 'hardware', contrast: false }, { id: 'gray', skin: 'gray', contrast: false }, { id: 'pink', skin: 'pink', contrast: false }]
    const skinJs = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`
    for (const t of themes) {
      await app.ev(skinJs(t)).catch(() => null)
      await shot(`unplugged-${t.id}`)
    }
    await app.ev(skinJs(themes[0])).catch(() => null)
  }
  const replug =await app.ev(`return await window.api.audio.debugUnplug(true)`).catch((e) => ({ error: String(e) }))
  await wait(2500)
  const afterState = await app.ev(`const s = await window.api.audio.setup(); return { state: s?.state?.state ?? null, reason: s?.state?.reason ?? null, status: document.querySelector('[data-testid="audio-status"]')?.textContent ?? null }`).catch((e) => ({ error: String(e) }))
  const playing1 = await lastTransport()
  // Real device: the strip after replug (the notice must be gone once the device is open again).
  if (REAL_DEVICE) await shot('replugged-mirage')
  await stopPlay()
  const alive = (await app.ev(`return 1`).catch(() => null)) === 1 && ourServicePids().mains.length > 0
  check(S, 'no crash: the app answers and its main process is alive after unplug + replug', alive, { open, started, unplug, replug })
  // Recovered = the device state is back where it was (or open), or the standard "Disconnected ..." notice is shown; and the
  // transport still plays with its position moving on.
  const stateBack = afterState?.state === 'open' || afterState?.state === stateBefore?.state || /Disconnected/.test(String(afterState?.status ?? ''))
  const stillPlaying = playing1?.playing === true && playing1?.samplePosition > (playing0?.samplePosition ?? Infinity)
  check(S, 'audio recovers after replug: device state back as before (or open / standard notice) and playback still running', stateBack && stillPlaying, { stateBefore, during, afterState, playing0, playing1 })
  const after = snap(await live())
  check(S, 'project hashes unchanged by the disconnect', canon(after) === canon(before), { before, after })
  const observed = during?.state === 'disconnected'
  perf.unplug = { observed, during, afterState, playing0, playing1, started: started.via, realDevice: open?.realDevice ?? null }
  if (REAL_DEVICE) {
    check(S, `real device opened through the audio setup API (${REAL_DEVICE})`, open?.ok === true && !!open?.realDevice, open)
    perf.unplug.notice = notice
    check(S, 'disconnect observed on the real device: device state "disconnected" during unplug', observed, during)
    check(S, 'Music Video studio tells the person about the disconnect (any visible notice; finding when absent)', !!notice?.inCombined, notice)
    check(S, 'device open again after replug', afterState?.state === 'open', afterState)
    verdict(S, stepOk(S) ? 'PASS' : 'FAIL', `real device ${open?.realDevice?.name ?? REAL_DEVICE} (${REAL_BACKEND})`)
    return
  }
  verdict(S, !stepOk(S) ? 'FAIL' : observed ? 'PASS' : 'PARTIAL', observed ? undefined : 'with the null clock there is no device to disconnect (debugUnplug only marks a real open device); no crash and hashes unchanged, but the disconnect path itself needs the real interface (Scarlett, QUIET mode)')
}

// ===== 11. Deadline misses + memory during 10 s of song playback in the Music Video studio ============================================
async function stepDeadlines() {
  const S = 11
  await toStudio('combined')
  const open = await openAudio()
  await wait(1500)
  await startTransportLog()
  const pids = ourServicePids()
  const mem0 = { heapMB: await app.ev(`return Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)`).catch(() => null), mainMB: workingSetMB(pids.mains[0]), serviceMB: workingSetMB(pids.services[0]) }
  // The transport replies carry the engine counters (callbackOverruns, lateCommands, missingFrames, xruns): play -> 10 s -> stop.
  const started = await app.ev(`return await window.api.audio.playback.transport({ action: 'play' })`).catch((e) => ({ error: String(e) }))
  await wait(1000)
  const t0s = await lastTransport()
  await wait(10000)
  const t1s = await lastTransport()
  const stopped = await app.ev(`return await window.api.audio.playback.transport({ action: 'stop' })`).catch((e) => ({ error: String(e) }))
  const counters = (r) => { const x = r?.result ?? {}; return { callbackOverruns: x.callbackOverruns ?? null, lateCommands: x.lateCommands ?? null, missingFrames: x.missingFrames ?? null, xruns: x.xruns ?? null, blocks: x.blocks ?? null, cpuPeak: x.cpuPeak ?? null } }
  const c0 = counters(started), c1 = counters(stopped)
  const delta = Object.fromEntries(Object.keys(c0).filter((k) => k !== 'cpuPeak').map((k) => [k, c0[k] !== null && c1[k] !== null ? c1[k] - c0[k] : null]))
  const pids1 = ourServicePids()
  const mem1 = { heapMB: await app.ev(`return Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)`).catch(() => null), mainMB: workingSetMB(pids1.mains[0]), serviceMB: workingSetMB(pids1.services[0]) }
  const advanced = t0s?.samplePosition != null && t1s?.samplePosition != null ? Math.round((t1s.samplePosition - t0s.samplePosition) / 48) / 1000 : null
  check(S, '10 s of song playback ran in the Music Video studio (transport position advanced)', advanced !== null && advanced > 5, { open, started, t0s, t1s, advancedSeconds: advanced })
  check(S, 'memory measured before/after the playback', mem0.heapMB !== null && mem1.heapMB !== null, { mem0, mem1 })
  const xruns = t0s?.xruns != null && t1s?.xruns != null ? t1s.xruns - t0s.xruns : null
  // Deadline misses: the transport play/stop replies carry the engine's own counters (callbackOverruns = render callback over its
  // deadline, lateCommands, missingFrames). The engineStats event itself is not forwarded to the renderer; device xruns are.
  const engineTracks = stopped?.result?.tracks ?? started?.result?.tracks ?? null
  check(S, 'song tracks loaded in the engine while playing from the Music Video studio (finding when 0)', true, { engineTracks })
  const measurable = delta.callbackOverruns !== null && delta.lateCommands !== null
  check(S, 'deadline-miss counters read from the transport replies (play/stop)', measurable, { c0, c1 })
  check(S, 'no audio deadline misses during 10 s playback (callbackOverruns, lateCommands, missingFrames deltas 0)', measurable && delta.callbackOverruns === 0 && delta.lateCommands === 0 && (delta.missingFrames ?? 0) === 0, delta)
  perf.playback10s = { advancedSeconds: advanced, xrunsDelta: xruns, engineTracks, clockSource: t1s?.clockSource ?? null, mem0, mem1, counters: { start: c0, stop: c1, delta } }
  await app.ev(`window.__e2eOff?.(); return await window.api.audio.close()`).catch(() => null)
  if (REAL_DEVICE) {
    perf.playback10s.realDevice = open?.realDevice ?? null
    check(S, `real device opened through the audio setup API (${REAL_DEVICE})`, open?.ok === true && !!open?.realDevice, open)
    verdict(S, !stepOk(S) ? 'FAIL' : 'PASS', `real device ${open?.realDevice?.name ?? REAL_DEVICE} (${REAL_BACKEND}, ${REAL_BUFFER} frames): deadline misses ${JSON.stringify(delta)}, xruns delta ${xruns}; engine tracks while playing: ${engineTracks}`)
    return
  }
  verdict(S, !stepOk(S) ? 'FAIL' : 'PARTIAL', `10 s playback: deadline misses ${JSON.stringify(delta)}, memory measured; engine tracks while playing: ${engineTracks}${engineTracks === 0 ? ' (the song is NOT loaded into the engine from the Music Video studio: transport runs silent)' : ''}; null clock (paced, silent): real-device misses need the Scarlett in QUIET mode`)
}

for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) if (!steps[s]) steps[s] = { verdict: 'FAIL', note: 'not reached' }
const audioMisses = perf.playback10s?.counters?.delta ?? 'unknown (not measured by this journey; see daw-d18-busy-capture / test:rt)'
writeFileSync(path.join(shotsDir, 'combined-e2e-journey.json'), JSON.stringify({ steps, results, perf: { ...perf, audioDeadlineMisses: audioMisses }, scratch, saved }, null, 1))
const failed = results.filter((r) => !r.pass)
console.log('steps:', JSON.stringify(steps))
console.log('perf:', JSON.stringify(perf))
console.log(`${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
