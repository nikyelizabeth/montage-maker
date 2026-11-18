// check: oneoff owner=R14-analysis-NF6-ui retire-after=never
// R14-analysis-NF6-ui cp1/cp3. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs
// Real app, Music Studio on, one plain Library audio sample (8 s: clicks at 120 bpm over C, Am, F, G pads, one chord per 2 beats... per bar).
// Pick the sample, Analyse (worker detection), then Halve the tempo and set "No key"; Reset to detected restores. Shots for help + self-review.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const theme = process.env.MM_CHECK_THEME ?? 'mirage'
const wav = path.join(process.env.TEMP ?? '.', `mm-music-analysis-${Date.now()}.wav`)
{
  const rate = 48000, secs = 8, n = rate * secs, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]] // C, Am, F, G; one bar (2 s at 120 bpm) each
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
const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const has = (t) => app.ev(`return !!document.querySelector('[data-testid="${t}"]')`)
const text = (t) => app.ev(`return document.querySelector('[data-testid="${t}"]')?.textContent ?? ''`)
const click = async (t) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(600) }
// The Sample library sits under the piano roll in the bottom editor pane: scroll every scrollable ancestor so the panel's
// row (sample name + analysis) is at the top of the pane; report the ancestors for diagnosis.
const scrollTo = (t) => app.ev(`const el = document.querySelector('[data-testid="${t}"]'); const row = el?.closest('li') ?? el; const out = [];
  for (let p = row?.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (p.scrollHeight > p.clientHeight + 4 && /(auto|scroll)/.test(cs.overflowY)) { const before = p.scrollTop; p.scrollTop += el.getBoundingClientRect().top - p.getBoundingClientRect().top - 150; out.push({ cls: p.className, h: p.clientHeight, before, after: p.scrollTop }) } }
  const r = row?.getBoundingClientRect(); const det = el?.closest('details');
  return { out, row: r && [Math.round(r.top), Math.round(r.height)], details: det && [det.dataset.testid, det.open], hidden: [...(function* () { for (let p = el; p; p = p.parentElement) if (getComputedStyle(p).display === 'none' || p.hidden) yield p.tagName + '.' + p.className })()] }`)
try {
  const file = await app.makeProject({ name: 'music-analysis', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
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
  if (theme !== 'mirage') await app.ev(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}; return true`)
  await app.makeLibrary(['images/photo01.png'])
  const made = await app.ev(`try { await window.api.library.import([${JSON.stringify(wav)}], 'copy', null, false, 'keep'); await new Promise((r) => setTimeout(r, 4000)); const s = await window.api.library.snapshot(); return { audio: s.assets.filter((a) => a.kind === 'audio').map((a) => a.id) } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  const id = made.audio?.[0]
  check('one audio sample is in the Library', !made.error && made.audio?.length === 1, made)
  if (!id) throw new Error('no audio item')
  await app.ev(`const d = document.querySelector('[data-testid="sampler-editor"]'); if (d) d.open = true; return true`)
  await wait(600)
  // A zone keeps the Sampler panel open (its <details> is open only while the sampler has zones).
  await app.ev(`const row = document.querySelector('[data-testid="sample-row-${id}"]'); const target = document.querySelector('[data-testid="sampler-editor"]'); const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true`)
  await wait(2500)
  // The Sampler (with its Sample library) is in the piano roll's More ▾ popover.
  await app.ev(`const m = document.querySelector('[data-testid="piano-more"]'); if (m && !m.open) m.querySelector('summary').click(); return !!m`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="sample-row-${id}"] button')?.click(); return true`)
  await wait(500)
  // R14-beats-overlay-import cp3: the import itself queues the analysis (worker, background), so the panel may already hold a result.
  for (let n = 0; n < 40 && !(await has(`music-bpm-${id}`)); n++) { await wait(500); await app.ev(`document.querySelector('[data-testid="sample-row-${id}"] button')?.click(); return true`); await wait(300) }
  const auto = await has(`music-bpm-${id}`)
  check('the import analysed the sample in the background (tempo shown without pressing Analyse)', auto, auto ? await text(`music-bpm-${id}`) : 'not yet')
  if (!auto) await click(`music-analyse-${id}`)
  for (let n = 0; n < 60 && !(await has(`music-bpm-${id}`)) && !(await has(`music-error-${id}`)); n++) await wait(500)
  const bpm = await text(`music-bpm-${id}`)
  check('Analyse shows a tempo near 120 bpm', /^1(19|20|21)(\.\d+)? bpm$/.test(bpm), { bpm, error: await text(`music-error-${id}`) })
  const key = await app.ev(`return document.querySelector('[data-testid="music-key-select-${id}"]')?.selectedOptions?.[0]?.textContent ?? ''`)
  check('Key & chords shows a key', key.length > 0 && key !== 'No key', key)
  const chords = await app.ev(`return [...document.querySelectorAll('[data-testid^="music-chord-${id}-"]')].map((b) => b.textContent)`)
  check('chord segments are listed', chords.length > 0, chords)
  const rowText = `${await text(`sample-bpm-${id}`)} ${await text(`sample-key-${id}`)}`
  check('the sample row shows the result, not "not analysed"', /120 BPM/.test(rowText) && /Key: C major/.test(rowText), rowText)
  console.log('SCROLL', JSON.stringify(await scrollTo(`music-analysis-${id}`)))
  await wait(300)
  await app.shot(path.join(shotsDir, `music-analysis-detected-${theme}.png`))
  // R14-beats-overlay-import cp2: beat / bar / onset overlay.
  const counts = await app.ev(`const q = (s) => document.querySelectorAll(s).length; return { beats: q('[data-testid^="beat-${id}-"]'), bars: q('[data-testid^="beat-${id}-"][data-bar="true"]') }`)
  check('the overlay draws beats (about 16 in 8 s) and bar starts (about 4)', counts.beats >= 14 && counts.beats <= 17 && counts.bars >= 3 && counts.bars <= 5, counts)
  await app.ev(`document.querySelector('[data-testid="beat-snap-${id}"]').value = 'off'; document.querySelector('[data-testid="beat-snap-${id}"]').dispatchEvent(new Event('change', { bubbles: true })); return true`)
  await app.ev(`const s = document.querySelector('[data-testid="beat-strip-${id}"]'); const r = s.getBoundingClientRect(); s.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width * 0.37, clientY: r.top + 10 })); return true`)
  await wait(800)
  const after = await app.ev(`return document.querySelectorAll('[data-testid^="beat-${id}-"]').length`)
  check('clicking the strip adds one beat', after === counts.beats + 1, { before: counts.beats, after })
  await app.ev(`document.querySelector('[data-testid="beat-${id}-3"]')?.click(); return true`)
  await click(`beat-bar-start-${id}`)
  await scrollTo(`beat-overlay-${id}`)
  await wait(300)
  await app.shot(path.join(shotsDir, `music-beat-overlay-${theme}.png`))
  await click(`beat-undo-${id}`)
  await click(`beat-undo-${id}`)
  const undone = await app.ev(`return document.querySelectorAll('[data-testid^="beat-${id}-"]').length`)
  check('two undos return to the detected beats', undone === counts.beats, { undone })
  await click(`music-halve-${id}`)
  check('Halve corrects the tempo', /^(59|60|61)(\.\d+)? bpm$/.test(await text(`music-bpm-${id}`)), await text(`music-bpm-${id}`))
  check('the tempo chip says corrected', /corrected/.test(await text(`music-tempo-conf-${id}`)))
  await app.ev(`const s = document.querySelector('[data-testid="music-chord-${id}-0"]'); s?.click(); return true`)
  await wait(400)
  await scrollTo(`music-analysis-${id}`)
  await wait(300)
  await app.shot(path.join(shotsDir, `music-analysis-corrected-${theme}.png`))
  // Same state in the Light theme (tokens only: the chips and buttons must stay readable).
  const was = await app.ev(`const t = document.documentElement.dataset.theme ?? ''; document.documentElement.dataset.theme = 'light'; return t`)
  await wait(500)
  await app.shot(path.join(shotsDir, 'music-analysis-corrected-light.png'))
  await app.ev(`document.documentElement.dataset.theme = ${JSON.stringify(was)}; return true`)
  await wait(300)
  await click(`music-reset-${id}`)
  check('Reset to detected restores the detected tempo', (await text(`music-bpm-${id}`)) === bpm, await text(`music-bpm-${id}`))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'music-analysis-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
