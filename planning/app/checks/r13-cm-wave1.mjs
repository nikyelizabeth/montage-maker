// check: oneoff owner=R13-CM-wave1 retire-after=never
// R13-CM-wave1: Music Video assists in the Combined timeline (CM-1 song energy, CM-2 suggested cuts, CM-7 shot coverage;
// CM-8 stem drawer already shipped). Isolated data (startFresh), musicStudio flag on, no audio hardware.
// Project: one 30 s scene, footage 0-10 s and 16-30 s (a 6 s gap), sections Intro 0-12 / Chorus 12-30, a 120 BPM song
// (30 s wav: quiet to 12 s, loud after, a burst at 20 s).
// 1. Music Video, Advanced: the assist bar is in the mixer summary bar; coverage strip + "Needs footage" gaps; summary text.
// 2. Energy curve drawn from the song's peaks (rises at the chorus).
// 3. Ghost markers: one at the section change (12 s, bar 7). Click it -> card; Tab accepts -> clip split (one more clip),
//    Ctrl+Z reverts; a second suggestion: Esc dismisses it (count drops), "Show dismissed" restores it.
// 4. Toggles hide the overlays; density "Many" gives at least as many suggestions as "Few".
// Shots: Mirage + Light, 1366x768.
// Run: node planning/app/checks/r13-cm-wave1.mjs   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 700)) }
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-cmw1-'))
const wav = path.join(dir, 'song.wav')
{
  const sr = 48000
  const frames = sr * 30
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const lv = t < 12 ? 0.08 : t >= 20 && t < 21 ? 0.95 : 0.6
    const v = Math.round(Math.sin(2 * Math.PI * 220 * t) * lv * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9573, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const studio = (id, key) => app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Digit${key}', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
const state = () => app.ev(`const q = (s) => document.querySelectorAll(s); return { bar: !!document.querySelector('[data-testid="mv-assist-bar"]'), summary: document.querySelector('[data-testid="mv-assist-summary"]')?.textContent ?? null, gaps: q('[data-testid="mv-gap"]').length, ghosts: [...q('[data-testid="mv-ghost"]')].map((g) => g.getAttribute('aria-label')), times: [...q('[data-testid="mv-ghost"]')].map((g) => +g.dataset.t), energy: document.querySelector('[data-testid="mv-energy"] path')?.getAttribute('d')?.length ?? 0, strip: q('.mv-cov-seg').length }`)
const clipCount = () => app.ev(`return window.__mmPreview.project.arrangement.scenes.reduce((n, s) => n + s.panels.reduce((m, p) => m + p.clips.length, 0), 0)`)
// Same theme switch as arch-b2-song-bar (root data attributes + the appearance event).
const setTheme = (skin) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 600)); return r.dataset.theme`)

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'CmWave1', resolution: '1280x720', fps: 30, sceneLength: 30, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  const sc = project.arrangement.scenes[0]
  const p0 = sc.panels[0]
  const c0 = p0.clips[0]
  // Lanes are sequential (the app repacks holes on the next edit), so the missing footage is a black filler clip.
  p0.clips = [{ ...c0, id: 'h1p0.0', start: 0, duration: 10 }, { ...c0, id: 'h1p0.f', sourceId: null, start: 10, duration: 6 }, { ...c0, id: 'h1p0.1', start: 16, duration: 14 }]
  project.arrangement.markers = [
    { id: 'mk1', t: 0, end: 12, name: 'Intro', color: '#3a7bd5' },
    { id: 'mk2', t: 12, end: 30, name: 'Chorus', color: '#d53a7b' }
  ]
  const sr = 48000
  project.music = {
    version: 1, sampleRate: sr, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], master: { gainDb: 0 }, markers: [],
    sources: [{ id: 'src1', ref: wav, name: 'song.wav', duration: 30, channels: 2, sampleRate: sr }],
    tracks: [{ id: 'trk1', type: 'audio', name: 'Song', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'mc1', media: { kind: 'music', id: 'src1' }, sourceStart: 0, length: 30 * sr, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }]
  }
  const file = path.join(dir, 'cmwave1.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(2000)

  await studio('combined', '3')
  await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); return true`)
  const s1 = await poll(`const s = document.querySelector('[data-testid="mv-assist-summary"]')?.textContent; return s && document.querySelector('[data-testid="mv-ghost"]') ? s : null`, 20000)
  const st1 = await state()
  // The 10-16 s hole crosses the Intro/Chorus boundary at 12 s, so it is one gap per section (10-12 and 12-16): 24/30 = 80%.
  check('1. assist bar in the Combined bar, coverage strip (2 sections) and a Needs-footage gap per section; summary shows coverage', st1.bar && st1.strip === 2 && st1.gaps === 2 && /Coverage 80% · 2 gaps/.test(s1 ?? ''), st1)
  const e = await poll(`return (document.querySelector('[data-testid="mv-energy"] path')?.getAttribute('d')?.length ?? 0) > 40 ? true : null`, 15000)
  check('2. energy curve drawn from the song peaks', e === true, await state())
  check('3a. ghost marker at the section change (0:12, bar 7)', st1.ghosts.some((g) => /0:12, bar 7/.test(g)), st1.ghosts)
  await app.shot(path.join(shotsDir, `r13-cmwave1-mirage-${size}.png`))

  // 3b. The 0:12 suggestion lies in the footage hole (10-16 s): Tab there must cut nothing and say so. The accept path
  //     uses a suggestion over footage (after 0:16) below.
  const before = await clipCount()
  const opened = await app.ev(`const g = [...document.querySelectorAll('[data-testid="mv-ghost"]')].find((b) => /0:12/.test(b.getAttribute('aria-label'))); g.click(); await new Promise((r) => setTimeout(r, 400)); return !!document.querySelector('[data-testid="mv-cut-card"]') && document.activeElement?.dataset.testid === 'mv-cut-accept'`)
  check('3b. clicking a ghost opens the card with focus on Accept', opened === true)
  await app.shot(path.join(shotsDir, `r13-cmwave1-card-mirage-${size}.png`))
  const gapNote = await app.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 500)); return document.querySelector('[data-testid="mv-assist-note"]')?.textContent ?? null`)
  check('3c. Tab on a suggestion inside the gap: nothing cut, the note says to add footage', /No footage at 0:12/.test(gapNote ?? '') && (await clipCount()) === before, { gapNote })
  await app.ev(`document.querySelector('[data-testid="mv-assist-density"] select, select[data-testid="mv-assist-density"]')?.focus(); const s = document.querySelector('[data-testid="mv-assist-density"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'high'); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  const many = await state()
  check('4a. density Many: at least as many suggestions as Few', many.ghosts.length >= st1.ghosts.length, { few: st1.ghosts.length, many: many.ghosts.length })
  const target = many.times.find((t) => t > 17 && t < 29)
  check('3d. a suggestion over footage exists (strong hit after 0:16)', target !== undefined, many.times)
  if (target !== undefined) {
    await app.ev(`document.querySelector('[data-testid="mv-ghost"][data-t="${target}"]').click(); await new Promise((r) => setTimeout(r, 400)); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
    const after = await clipCount()
    const note = await app.ev(`return document.querySelector('[data-testid="mv-assist-note"]')?.textContent ?? null`)
    const st3 = await state()
    st3.clips = await app.ev(`return window.__mmPreview.project.arrangement.scenes.map((s) => [s.start, s.duration, s.panels.map((p) => [p.offset, p.mirrorOf, p.hidden ?? null, p.clips.map((c) => [c.start, c.duration, c.sourceId])])])`)
    check('3e. Tab accepts: the clip is split (one more clip), that suggestion is gone (now an existing cut)', after === before + 1 && /^Cut at/.test(note ?? '') && !st3.times.includes(target), { target, before, after, note, times: st3.times, clips: st3.clips })
    await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
    check('3f. Ctrl+Z reverts the accepted cut (one undo step)', (await clipCount()) === before, { now: await clipCount() })
  }
  const n0 = (await state()).ghosts.length
  await app.ev(`document.querySelector('[data-testid="mv-ghost"]').click(); await new Promise((r) => setTimeout(r, 400)); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  const st4 = await state()
  const restore = await app.ev(`return document.querySelector('[data-testid="mv-assist-restore"]')?.textContent ?? null`)
  check('3g. Esc dismisses one suggestion; "Show dismissed (1)" appears', st4.ghosts.length === n0 - 1 && /Show dismissed \(1\)/.test(restore ?? ''), { n0, n1: st4.ghosts.length, restore })
  await app.ev(`document.querySelector('[data-testid="mv-assist-restore"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('3h. Show dismissed restores it', (await state()).ghosts.length === n0)
  await app.ev(`for (const id of ['mv-assist-energy', 'mv-assist-cuts', 'mv-assist-coverage']) document.querySelector('[data-testid="' + id + '"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const off = await state()
  check('4b. the three toggles hide energy, ghosts and coverage', off.energy === 0 && off.ghosts.length === 0 && off.gaps === 0 && off.strip === 0, off)
  await app.ev(`for (const id of ['mv-assist-energy', 'mv-assist-cuts', 'mv-assist-coverage']) document.querySelector('[data-testid="' + id + '"]').click(); await new Promise((r) => setTimeout(r, 500)); const s = document.querySelector('[data-testid="mv-assist-density"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'low'); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  const theme = await setTheme('light')
  await wait(800)
  await app.shot(path.join(shotsDir, `r13-cmwave1-light-${size}.png`))
  check('light theme shot taken', theme !== null, { theme })
  writeFileSync(path.join(shotsDir, 'r13-cm-wave1.json'), JSON.stringify({ st1, many, st4 }, null, 2))
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
