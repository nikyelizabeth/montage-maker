// check: oneoff owner=claude-midi-recovery retire-after=never
// DAW-D3b cp2: a finished-but-unplaced MIDI take (after restart) is offered on open and placed once as one edit.
// Uses a saved project (stable path-hash identity), an unprotected profile and isolated data under %TEMP%.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const openMusic = `const b = document.querySelector('[data-studio="music"]'); if (b) b.click(); else { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 200)); [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.includes('Music Studio'))?.click() } return true`
// Instrument-lane MIDI clips are not drawn in this version, so the applied edit is read from the title state: Saved -> Unsaved with Undo enabled.
const clipCount = `return /Unsaved/.test(document.body.innerText) && ![...document.querySelectorAll('button')].find((b) => b.title === 'Undo' || b.getAttribute('aria-label') === 'Undo')?.disabled ? 1 : 0`
try {
  const file = app.path('recovery.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const music = starterMusicSection({})
  music.tracks.push({ id: 'inst1', type: 'instrument', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false })
  music.midi = { formatVersion: 1, clips: [] }
  project.music = music; fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(openMusic)
  await wait(800)
  await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
  check('section synced to main', (await app.ev(`return await window.api.audio.playback.sync(${JSON.stringify(music)}, {})`))?.ok)
  check('select test MIDI input', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-test-midi-input'])`))?.ok)
  await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find(x => /Lead/.test(x.textContent)); b?.click(); return !!b`)
  check('Record MIDI enabled', await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`))
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  check('take started', await poll(`await window.api.audio.debugAdvance(480); return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`))
  await app.ev(`return await window.api.audio.midi.debugInput([[0x90,64,100],[0x80,64,0]])`)
  await app.ev(`return await window.api.audio.debugAdvance(24000)`)
  await wait(500)
  // Finish the take WITHOUT placing it (as if the app died right after the take ended).
  const stopped = await app.ev(`return await window.api.audio.midiCapture({ action: 'stop' })`)
  check('take finished on disk, not placed', stopped?.ok && stopped.state?.capture?.phase === 'finished', stopped)
  const journals = fs.readdirSync(path.join(app.data, 'midi-takes')).filter((f) => /\.mmmidi$/.test(f))
  check('one journal on disk', journals.length === 1, journals)
  await app.open(file, { music: true })
  await app.ev(openMusic)
  const shown = await poll(`return !!document.querySelector('[data-testid="midi-recovery"]')`, 20000)
  if (!shown) {
    const j = path.join(app.data, 'midi-takes', journals[0])
    const text = fs.readFileSync(j).toString('latin1')
    console.log('DEBUG token in journal:', /"projectToken":"([^"]+)"/.exec(text)?.[1], 'expected:', createHash('sha256').update(path.resolve(file).toLowerCase()).digest('hex').slice(0, 32))
    console.log('DEBUG unplaced reply:', JSON.stringify(await app.ev(`return await window.api.audio.midiCapture({ action: 'unplaced' })`)))
  }
  check('recovery notice shown on open', shown)
  await app.shot(path.join(shotsDir, 'claude-midi-recovery-notice.png')).catch(() => {})
  const before = await app.ev(clipCount)
  await app.ev(`document.querySelector('[data-testid="midi-recovery-place"]').click(); return true`)
  await wait(800)
  const after = await app.ev(clipCount)
  await app.shot(path.join(shotsDir, 'claude-midi-recovery-placed.png')).catch(() => {})
  const err = await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`)
  check('place adds one clip and shows no error', after === before + 1 && !err, { before, after, err })
  check('notice gone after placing', !(await app.ev(`return !!document.querySelector('[data-testid="midi-recovery"]')`)))
  check('journal kept on disk', fs.readdirSync(path.join(app.data, 'midi-takes')).some((f) => /\.mmmidi$/.test(f)))
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'claude-midi-recovery-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
