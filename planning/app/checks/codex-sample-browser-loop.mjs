// check: oneoff owner=codex-sample-browser-loop retire-after=never
// DAW-D13c3 cp2. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-browser-loop.mjs
// Real app, Music Studio on, one plain Library audio sample (1 s of a 480 Hz tone, which repeats). The loop control is hidden in the
// sampler zone until "Find loop" has run on the browser row; Apply sets the zone loop points in one edit; Undo clears, Redo restores.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const wav = path.join(process.env.TEMP ?? '.', `mm-loop-${Date.now()}.wav`)
{
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 480 * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(wav, buf)
}
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const has = (t) => app.ev(`return !!document.querySelector('[data-testid="${t}"]')`)
const click = async (t) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(500) }
const key = (k, extra = {}) => app.ev(`document.querySelector('[data-testid="sampler-editor"]').focus?.(); document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true,...${JSON.stringify(extra)}}));return true`)
const zone = async () => (await wait(800), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler?.zones?.[0]
try {
  const file = await app.makeProject({ name: 'sample-loop', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  await app.makeLibrary(['images/photo01.png'])
  const made = await app.ev(`try { await window.api.library.import([${JSON.stringify(wav)}], 'copy', null, false, 'keep'); await new Promise((r) => setTimeout(r, 4000)); const s = await window.api.library.snapshot(); return { audio: s.assets.filter((a) => a.kind === 'audio').map((a) => a.id) } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  const id = made.audio?.[0]
  check('one audio sample is in the Library', !made.error && made.audio?.length === 1, made)
  if (!id) throw new Error('no audio item')
  await app.ev(`const d = document.querySelector('[data-testid="sampler-editor"]'); if (d) d.open = true; return true`)
  await wait(600)
  await app.ev(`const row = document.querySelector('[data-testid="sample-row-${id}"]'); const target = document.querySelector('[data-testid="sampler-editor"]'); const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true`)
  await wait(2500)
  check('the zone exists and the loop control is hidden before a loop is found', (await zone()) && !(await has('sampler-loop-0')))
  await app.ev(`document.querySelector('[data-testid="sample-row-${id}"] button')?.click(); return true`)
  await wait(400)
  if (!(await has(`sample-loop-find-${id}`))) console.log('DIAG', await app.ev(`return document.querySelector('[data-testid="sample-row-${id}"]')?.outerHTML?.slice(0, 900) ?? 'no row'`))
  await click(`sample-loop-find-${id}`)
  for (let n = 0; n < 40 && !(await has(`sample-loop-msg-${id}`)); n++) await wait(500)
  const msg = await app.ev(`return document.querySelector('[data-testid="sample-loop-msg-${id}"]')?.textContent ?? ''`)
  check('Find loop reports a loop for the repeating tone', /Loop found/.test(msg), msg)
  check('the zone now offers Apply found loop', await has('sampler-loop-apply-0'))
  await app.shot(path.join(shotsDir, 'sample-loop-found.png'))
  await click('sampler-loop-apply-0')
  const applied = await zone()
  check('Apply sets the zone loop points in one edit', applied && applied.loopEndSample > applied.loopStartSample, applied)
  await key('z', { ctrlKey: true }); await wait(300)
  const undone = await zone()
  check('Undo clears the loop points', undone && undone.loopStartSample === undefined, undone)
  await key('z', { ctrlKey: true, shiftKey: true }); await wait(300)
  const redone = await zone()
  check('Redo restores them', redone && redone.loopStartSample === applied?.loopStartSample, redone)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-loop-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
