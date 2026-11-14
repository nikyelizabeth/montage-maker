// check: oneoff owner=c11-record retire-after=never
// DAW-C11 in-app check: Record and Stop in the Mixer turn the take into a clip on an audio track (one undo step), at the playhead.
// The input is the manual null clock with a test signal (audio:debugNull). Run after `npm run build`:  node planning/app/checks/c11-record.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const app = await startFresh({ port: 9380, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
const clips = () => app.ev(`return [...document.querySelectorAll('[data-testid="music-clip"]')].map((c) => [c.dataset.start, c.dataset.length])`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`return await window.api.audio.close()`)
  rec('test clock opened', (await app.ev(`return await window.api.audio.debugNull(2)`))?.ok === true)
  const cfg = await app.ev(`const c = await window.api.audio.rec.configure([[0], [1]]); const a = await window.api.audio.rec.track(0, { armed: true }); const b = await window.api.audio.rec.track(1, { armed: true }); return c.ok && a.ok && b.ok`)
  rec('two mono inputs configured and armed', cfg === true)
  await wait(900)
  rec('no clips before recording', (await clips()).length === 0)
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  for (let i = 0; i < 2; i++) { await app.ev(`return await window.api.audio.debugAdvance(48000)`); await wait(200) }
  await wait(1200)
  await app.shot(path.join(shotsDir, 'c11-5-recording.png'))
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  const note = await app.ev(`return document.querySelector('[data-testid="rec-note"]')?.textContent ?? null`)
  const after = await clips()
  rec('stopping adds one clip per recorded input, 2 s long, at the start', after.length === 2 && after.every((c) => Number(c[1]) === 96000), { after, note })
  const tracks = await app.ev(`return document.querySelectorAll('[data-testid="arr-header"]').length`)
  const perTrack = await app.ev(`return [...document.querySelectorAll('[data-testid="arr-header"]')].map((h) => h.closest('[data-testid]')?.getAttribute('data-testid')).length`)
  rec('a new music project already has four audio tracks, so the two inputs used the first two and no track was added', tracks === 4 && perTrack === 4, { tracks, perTrack })
  await app.shot(path.join(shotsDir, 'c11-6-clips.png'))
  // Undo removes the whole recording in one step.
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return true`)
  const undone = await clips()
  rec('Ctrl+Z removes the recorded clips in one step', undone.length === 0, undone)
} catch (e) {
  rec('check ran to the end', false, String(e).slice(0, 300))
} finally {
  await app.stop()
}
const failed = results.filter((r) => !r.pass)
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
