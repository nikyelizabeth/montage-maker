// check: oneoff owner=R14-fit-to-length-ui retire-after=never
// R14-fit-to-length-ui cp4/cp5. Run with:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-fit-to-length.mjs <theme> [dpr] [WxH]
// theme: mirage | studio | hardware | light | gray | pink | hc. Real app, Music Studio on, one Library song (44.1 kHz, 48 s,
// 120 bpm, one chord per 4-bar phrase C C F C F C, clicks with accented downbeats) and a 32 s video (one photo).
// 1. Music Studio: right-click the song's clip -> "Fit to length…" (enabled) -> type 0:40 -> Find variations (real worker
//    analysis + planner) -> variations listed -> shot -> Apply -> the clip is replaced by its pieces (one undo step).
// 2. Video: Ctrl K "Fit music to video…" -> the dialog targets the video length -> Find -> shot -> Cancel leaves the project.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const theme = process.argv[2] || 'mirage'
const dpr = Number(process.argv[3]) > 0 && Number(process.argv[3]) !== 1 ? process.argv[3] : null
const size = /^\d+x\d+$/.test(process.argv[4] ?? '') ? process.argv[4] : '1366x768'
const tag = `${theme}${dpr ? `-${Math.round(Number(dpr) * 100)}` : ''}-${size}`

const RATE = 44100
const SECS = 48
const wav = path.join(process.env.TEMP ?? '.', `mm-fit-to-length-${Date.now()}.wav`)
{
  const n = RATE * SECS, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  const C = [60, 64, 67], F = [53, 57, 60]
  const phrases = [C, C, F, F, C, C] // 8 s (4 bars at 120 bpm) each; F->F allows one exact 4-bar (8 s) cut
  const hz = (m) => 440 * 2 ** ((m - 69) / 12)
  const beat = RATE / 2
  for (let i = 0; i < n; i++) {
    const t = i / RATE
    let v = 0
    for (const m of phrases[Math.min(5, Math.floor(t / 8))]) for (const o of [1, 2]) v += Math.sin(2 * Math.PI * hz(m) * o * t) * (o === 1 ? 0.06 : 0.02)
    const k = i % beat
    const down = Math.floor(i / beat) % 4 === 0
    if (k < 480) v += Math.sin(2 * Math.PI * (down ? 1000 : 1500) * k / RATE) * (down ? 0.7 : 0.4) * (1 - k / 480)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9396, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop', ...(dpr ? { MM_TEST_DPR: dpr } : {}) } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const has = (t) => app.ev(`return !!document.querySelector('[data-testid="${t}"]')`)
const text = (t) => app.ev(`return document.querySelector('[data-testid="${t}"]')?.textContent ?? ''`)
const click = async (t, ms = 600) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(ms) }
const typeInto = (t, v) => app.ev(`const e = document.querySelector('[data-testid="${t}"]'); const i = e instanceof HTMLInputElement ? e : e?.querySelector('input'); if (!i) throw Error('no input ${t}: ' + (e?.outerHTML ?? 'missing').slice(0, 200)); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true`)
const studio = (id) => app.ev(`let b = document.querySelector('[data-studio="${id}"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="${id}"]'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return !!b`)
const ctrlK = (label) => app.ev(`document.activeElement?.blur(); (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]'))?.click(); await new Promise((r) => setTimeout(r, 400));
  const i = document.querySelector('.cmd-search input'); if (!i) return { open: false }
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(label)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 400))
  const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => o.textContent.includes(${JSON.stringify(label)}))
  const disabled = opt?.getAttribute('aria-disabled') === 'true'
  if (opt && !disabled) opt.click(); await new Promise((r) => setTimeout(r, 600)); return { open: true, found: !!opt, disabled }`)
const waitFor = async (t, ms = 30000) => { for (let n = 0; n < ms / 250 && !(await has(t)); n++) await wait(250); return has(t) }
const applyTheme = async () => {
  if (theme === 'mirage') return
  const skin = theme === 'hc' ? 'mirage' : theme
  await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; ${theme === 'hc' ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); return true`)
  await wait(500)
}
const dialogBox = () => app.ev(`const d = document.querySelector('[data-testid="fit-dialog"]')?.closest('[role="dialog"]'); if (!d) return null; const r = d.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, vh: innerHeight }`)

try {
  await app.makeLibrary(['images/photo01.png'])
  const made = await app.ev(`try { await window.api.library.import([${JSON.stringify(wav)}], 'copy', null, false, 'keep'); await new Promise((r) => setTimeout(r, 3000)); const s = await window.api.library.snapshot(); const a = s.assets.find((x) => x.kind === 'audio'); return a ? { id: a.id, src: a.src } : { error: 'no audio' } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  check('the song is in the Library', !!made.id && !!made.src, made)
  if (!made.id) throw new Error('no library song')

  const file = await app.makeProject({ name: 'fit-to-length', sceneLength: 32, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(file, 'utf8'))
  const sr = 48000
  const music = starterMusicSection({ sampleRate: sr })
  music.sources = [{ id: 'fit-src', ref: made.src, name: 'song.wav', duration: SECS, channels: 1, sampleRate: RATE }]
  music.tracks = [{ id: 'fit-audio', type: 'audio', name: 'Song', gainDb: 0, pan: 0, mute: false, solo: false, clips: [
    { id: 'fit-clip', media: { kind: 'music', id: 'fit-src' }, sourceStart: 0, length: sr * SECS, start: 0, fadeIn: 0, fadeOut: 0, gainDb: 0, anchor: 'musical' }
  ] }]
  project.music = music
  project.audio = [{ id: 'fit-a1', path: made.src, name: 'song.wav', duration: SECS, assetId: made.id }]
  project.render = { ...project.render, photoDuration: 32 }
  project.panels = (project.panels ?? []).map((pl) => ({ ...pl, photoDuration: 32 }))
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await studio('music')
  await wait(1000)
  await applyTheme()

  // ---- 1. Music Studio: clip context menu -------------------------------------------------------------------------
  const menu = await app.ev(`const el = document.querySelector('[data-testid="music-clip"]'); if (!el) return { clip: false }; const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 30, clientY: r.top + 10 })); await new Promise((r) => setTimeout(r, 500));
    const items = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')]; const fit = items.find((i) => i.textContent.includes('Fit to length'));
    return { clip: true, items: items.map((i) => i.textContent.trim()), fit: !!fit, disabled: fit?.getAttribute('aria-disabled') === 'true' || fit?.disabled === true, title: fit?.getAttribute('title') ?? '' }`)
  check('Music Studio clip menu has an enabled "Fit to length…"', menu.fit && !menu.disabled, menu)
  await app.shot(path.join(shotsDir, `fit-to-length-menu-${tag}.png`))
  await app.ev(`const fit = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].find((i) => i.textContent.includes('Fit to length')); fit?.click(); return !!fit`)
  await wait(600)
  check('the menu entry opens the dialog', await waitFor('fit-dialog', 5000), await text('fit-subject'))
  // The project has a video, so the dialog starts on "End of the video"; switch to a typed length.
  check('with a video the target starts on "End of the video"', await app.ev(`return document.querySelector('[data-testid="fit-target-video"]')?.getAttribute('aria-selected') === 'true'`), await text('fit-target-value'))
  await click('fit-target-typed', 400)
  await typeInto('fit-target-input', '0:40')
  await wait(300)
  await click('fit-find', 400)
  const found = await waitFor('fit-variations', 60000)
  const error = await text('fit-error')
  const variations = await app.ev(`return [...document.querySelectorAll('[data-testid^="fit-variation-"]')].map((b) => b.textContent)`)
  check('Find variations lists 1-4 variations from the real analysis', found && variations.length >= 1 && variations.length <= 4, { variations, error })
  check('the first variation ends exactly at 0:40', /0:40/.test(variations[0] ?? '') && /Ends exactly/.test(variations[0] ?? ''), variations[0])
  check('joins with ◀ beat / beat ▶ are listed', await has('fit-seam-0'), await text('fit-seam-0'))
  check('the bar strip is shown', await has('fit-strip'), await app.ev(`return document.querySelectorAll('.fit-bar').length`))
  const box = await dialogBox()
  check('the dialog stays inside the window', box && box.top >= 0 && box.left >= 0 && box.bottom <= box.vh && box.right <= box.vw, box)
  await app.shot(path.join(shotsDir, `fit-to-length-${tag}.png`))
  const clipsBefore = await app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
  await click('fit-apply', 1000)
  const clipsAfter = await app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
  check('Apply replaces the clip by its pieces and closes the dialog', !(await has('fit-dialog')) && clipsAfter > clipsBefore, { clipsBefore, clipsAfter })
  // One undo step brings the single clip back.
  await app.ev(`document.activeElement?.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); return true`)
  await wait(800)
  const clipsUndo = await app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
  check('Ctrl+Z (one step) brings the original clip back', clipsUndo === clipsBefore, { clipsUndo })

  // ---- 2. Video: Ctrl K "Fit music to video…" ------------------------------------------------------------------------
  await studio('video')
  await wait(1200)
  const k = await ctrlK('Fit music to video')
  if (!(await waitFor('fit-dialog', 3000))) k.note = await app.ev(`return [...document.querySelectorAll('[role="status"], .panel-note, .tl-note')].map((e) => e.textContent).join(' | ')`)
  check('Ctrl K finds "Fit music to video…" in Video and opens the dialog', k.found && !k.disabled && (await waitFor('fit-dialog', 5000)), k)
  check('the target is the video length', /Video length 0:32/.test(await text('fit-target-value')), await text('fit-target-value'))
  await click('fit-find', 400)
  const vfound = await waitFor('fit-variations', 60000)
  const vvar = await app.ev(`return [...document.querySelectorAll('[data-testid^="fit-variation-"]')].map((b) => b.textContent)`)
  check('variations for the video length', vfound && vvar.length >= 1, { vvar, error: await text('fit-error') })
  await app.shot(path.join(shotsDir, `fit-to-length-video-${tag}.png`))
  await click('fit-cancel', 600)
  check('Cancel closes the dialog', !(await has('fit-dialog')))
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  const failed = results.filter((r) => !r.pass).length
  console.log(`RESULT ${results.length - failed}/${results.length} passed (${tag})`)
  writeFileSync(path.join(shotsDir, `fit-to-length-results-${tag}.json`), JSON.stringify(results, null, 2))
  await app.stop()
}
