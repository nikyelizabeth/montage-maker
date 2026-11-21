// check: oneoff owner=st6a2-midi-clock-ui retire-after=never
// ST6a2 cp5/cp7: the Send/Follow MIDI Clock rows in Settings > Audio & MIDI > Timecode sync, in the real app (isolated data).
// 1. Rows exist, Off by default; saving round-trips (set -> get); Ctrl K "Toggle MIDI Clock leader" flips clockLeader and back.
// 2. Shot of the section with both clock rows: planning/app/shots/st6a2-midi-clock-<size>.png (READ it).
// Run: node planning/app/checks/st6a2-midi-clock-ui.mjs [1366x768]   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = process.argv[2] ?? '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600)) }
const ctrlK = (text) => `
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
  await new Promise((r) => setTimeout(r, 700));
  const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(text)}); inp.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 600));
  const first = [...dlg.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim())[0] ?? null;
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await new Promise((r) => setTimeout(r, 900));
  return first`

const app = await startFresh({ port: 9548, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Clock', resolution: '1920x1080', fps: 25, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-st6a2-')), 'clock.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)

  const def = await app.ev(`const r = await window.api.audio.timecodeSync.get(); return { on: r.settings.clockLeader, out: r.settings.clockOutputId, fol: r.settings.clockFollower }`)
  check('Off by default', def?.on === false && def.out === null && def.fol === false, def)

  const first = await app.ev(ctrlK('Toggle MIDI Clock leader'))
  check('Ctrl K lists "Toggle MIDI Clock leader" first', /Toggle MIDI Clock leader/.test(first ?? ''), first)
  const on = await app.ev(`return (await window.api.audio.timecodeSync.get()).settings.clockLeader`)
  check('Ctrl K command turns the clock leader on (saved)', on === true, on)
  await app.ev(ctrlK('Toggle MIDI Clock leader'))
  const off = await app.ev(`return (await window.api.audio.timecodeSync.get()).settings.clockLeader`)
  check('running it again turns it off (round trip)', off === false, off)

  await app.ev(ctrlK('Timecode sync settings'))
  const out0 = await app.ev(`const r = await window.api.audio.midi.setup(); return r?.devices?.outputs?.[0]?.id ?? null`)
  const cur = (await app.ev(`return (await window.api.audio.timecodeSync.get()).settings`))
  await app.ev(`await window.api.audio.timecodeSync.set(${JSON.stringify({ ...cur, clockLeader: true, clockOutputId: out0, clockFollower: true, clockInputId: null })}); window.dispatchEvent(new CustomEvent('mm:timecode-sync-changed')); return true`)
  await wait(900)
  const rows = await app.ev(`const q = (t) => document.querySelector('[data-testid="' + t + '"]');
    const sec = q('sync-clock-leader'); const fol = q('sync-clock-follower'); const sw = q('sync-clock-leader-on'); const out = q('sync-clock-output');
    sec?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400));
    return { leaderRow: !!sec, followRow: !!fol, switchOn: sw?.getAttribute('aria-checked'), switchRole: sw?.getAttribute('role'), outputEnabled: !!out && !out.disabled,
      cards: document.querySelectorAll('[data-testid="timecode-sync"] > .ui-card').length, status: q('sync-status')?.innerText ?? null }`)
  check('Send/Follow MIDI Clock rows shown; switch on enables the output picker', rows?.leaderRow && rows.followRow && rows.switchOn === 'true' && rows.switchRole === 'switch' && rows.outputEnabled, rows)
  await app.shot(path.join(shotsDir, `st6a2-midi-clock-${size}.png`))
  const saved = await app.ev(`const s = (await window.api.audio.timecodeSync.get()).settings; return { on: s.clockLeader, out: s.clockOutputId }`)
  check('settings round-trip (clock leader on, output kept)', saved?.on === true && saved.out === out0, { saved, out0 })
  await app.ev(`return await window.api.audio.timecodeSync.set(${JSON.stringify({ ...cur, clockLeader: false, clockOutputId: null, clockFollower: false, clockInputId: null })})`)
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
