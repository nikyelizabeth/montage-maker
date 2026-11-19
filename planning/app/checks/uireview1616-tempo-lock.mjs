// check: oneoff owner=UIREVIEW-FIX-REVIEW-1.6.16-ml retire-after=1.6.17
// UI review of FIX-REVIEW-1.6.16-ml M3: after a hand beat edit, Halve / Double / Set tempo are disabled with a reason
// (title), Analyse stays disabled for a current analysis, Enter in the tempo field shows the reason. One shot per theme.
//   hw.ps1 check planning/app/checks/uireview1616-tempo-lock.mjs <mirage|light|hc> [1366x768]
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const theme = process.argv[2] || 'mirage'
const size = /^\d+x\d+$/.test(process.argv[3] ?? '') ? process.argv[3] : '1366x768'
const wav = path.join(process.env.TEMP ?? '.', `mm-uireview1616-${Date.now()}.wav`)
{
  const rate = 48000, secs = 8, n = rate * secs, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
  const hz = (m) => 440 * 2 ** ((m - 69) / 12)
  const beat = rate / 2
  for (let i = 0; i < n; i++) {
    const t = i / rate
    let v = 0
    for (const m of chords[Math.floor(t / 2) % 4]) for (const o of [1, 2]) v += Math.sin(2 * Math.PI * hz(m) * o * t) * (o === 1 ? 0.06 : 0.02)
    const k = i % beat
    if (k < 480) v += Math.sin(2 * Math.PI * 1500 * k / rate) * 0.5 * (1 - k / 480)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)
  }
  writeFileSync(wav, buf)
}
const app = await startFresh({ port: 9396, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const has = (t) => app.ev(`return !!document.querySelector('[data-testid="${t}"]')`)
const scrollTo = (t) => app.ev(`const el = document.querySelector('[data-testid="${t}"]'); const row = el?.closest('li') ?? el;
  for (let p = row?.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (p.scrollHeight > p.clientHeight + 4 && /(auto|scroll)/.test(cs.overflowY)) p.scrollTop += el.getBoundingClientRect().top - p.getBoundingClientRect().top - 40 } return true`)
try {
  const file = await app.makeProject({ name: 'tempo-lock', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  if (theme !== 'mirage') {
    const skin = theme === 'hc' ? 'mirage' : theme
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; ${theme === 'hc' ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); return true`)
    await wait(500)
  }
  await app.makeLibrary(['images/photo01.png'])
  const made = await app.ev(`try { await window.api.library.import([${JSON.stringify(wav)}], 'copy', null, false, 'keep'); await new Promise((r) => setTimeout(r, 4000)); const s = await window.api.library.snapshot(); return { audio: s.assets.filter((a) => a.kind === 'audio').map((a) => a.id) } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  const id = made.audio?.[0]
  if (!id) throw new Error('no audio item ' + JSON.stringify(made))
  await app.ev(`const d = document.querySelector('[data-testid="sampler-editor"]'); if (d) d.open = true; return true`)
  await wait(600)
  await app.ev(`const row = document.querySelector('[data-testid="sample-row-${id}"]'); const target = document.querySelector('[data-testid="sampler-editor"]'); const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true`)
  await wait(2500)
  await app.ev(`const m = document.querySelector('[data-testid="piano-more"]'); if (m && !m.open) m.querySelector('summary').click(); return !!m`)
  await wait(600)
  for (let n = 0; n < 60 && !(await has(`music-bpm-${id}`)); n++) { await app.ev(`document.querySelector('[data-testid="sample-row-${id}"] button')?.click(); return true`); await wait(500) }
  if (!(await has(`music-bpm-${id}`))) { await app.ev(`document.querySelector('[data-testid="music-analyse-${id}"]')?.click(); return true`); for (let n = 0; n < 60 && !(await has(`music-bpm-${id}`)); n++) await wait(500) }
  const state = () => app.ev(`const q = (t) => document.querySelector('[data-testid="' + t + '-${id}"]'); const b = (t) => ({ disabled: !!q(t)?.disabled, title: q(t)?.getAttribute('title') ?? null });
    return { bpm: q('music-bpm')?.textContent, analyse: b('music-analyse'), halve: b('music-halve'), double: b('music-double'), set: b('music-bpm-set'), reset: b('music-reset'), input: { disabled: !!q('music-bpm-input')?.disabled } }`)
  const before = await state()
  check('detected: Halve / Double enabled, no lock reason', !before.halve.disabled && !before.double.disabled && !before.halve.title, before)
  // A hand edit: click the beat strip (snap off) to add a beat.
  await app.ev(`const s = document.querySelector('[data-testid="beat-snap-${id}"]'); if (s) { s.value = 'off'; s.dispatchEvent(new Event('change', { bubbles: true })) } return true`)
  await app.ev(`const s = document.querySelector('[data-testid="beat-strip-${id}"]'); const r = s.getBoundingClientRect(); s.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width * 0.37, clientY: r.top + 10 })); return true`)
  await wait(900)
  const locked = await state()
  check('hand-edited: Halve / Double / Set tempo disabled with the reason as title', locked.halve.disabled && locked.double.disabled && locked.set.disabled && /edited by hand/.test(locked.halve.title ?? '') && locked.set.title === locked.halve.title, locked)
  check('hand-edited: Analyse stays disabled for a current analysis; Reset to detected enabled', locked.analyse.disabled && !locked.reset.disabled, locked)
  // FIX-UIREVIEW-1.6.16 cp5: the Tempo (BPM) field is disabled too, every tempo control is described by the reason (no hover
  // needed), a "?" tip sits next to them and the tempo chip says "from beats".
  const a11y = await app.ev(`const q = (t) => document.querySelector('[data-testid="' + t + '-${id}"]');
    const reason = q('music-tempo-lock'); const ids = (t) => (q(t)?.getAttribute('aria-describedby') ?? '').split(' ');
    return { input: !!q('music-bpm-input')?.disabled, reason: reason?.textContent ?? null,
      described: ['music-bpm-input', 'music-halve', 'music-double', 'music-bpm-set'].every((t) => reason && ids(t).includes(reason.id)),
      tip: !!q('music-tempo')?.querySelector('.info-tip, [aria-label*="tempo is locked" i], button[aria-haspopup]'), chip: q('music-tempo-conf')?.textContent ?? null }`)
  check('hand-edited: Tempo (BPM) field disabled; all four controls described by the reason; "?" tip; chip "from beats"', a11y.input && /edited by hand/.test(a11y.reason ?? '') && a11y.described && a11y.tip && a11y.chip === 'from beats', a11y)
  await scrollTo(`music-analysis-${id}`)
  await wait(300)
  await app.shot(path.join(shotsDir, `uireview1616-tempo-lock-${theme}-${size}.png`))
} catch (error) {
  check('check ran to completion', false, String(error))
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
