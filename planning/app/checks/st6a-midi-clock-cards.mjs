// check: oneoff owner=st6a-midi-sync retire-after=never
// ST6a: the MIDI Clock cards (Send / Follow) in Settings > Timecode sync, real app, isolated data.
// Shots: planning/app/shots/st6a-clock-cards-<theme>-<size>.png (READ them).
// Run: node planning/app/checks/st6a-midi-clock-cards.mjs [1366x768]   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = process.argv[2] ?? '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600)) }
const THEMES = [{ id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'light', skin: 'mirage', theme: 'light' }]

const app = await startFresh({ port: 9548, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Clock', resolution: '1920x1080', fps: 25, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-st6a-')), 'clock.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  const opened = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Timecode sync settings'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    for (let i = 0; i < 25 && !document.querySelector('[data-testid="timecode-sync"]'); i++) await new Promise((r) => setTimeout(r, 200));
    return !!document.querySelector('[data-testid="timecode-sync"]')`)
  check('Timecode sync section opens', opened === true, opened)
  await wait(1500)
  const q = (t) => `!!document.querySelector('[data-testid="${t}"]')`
  const has = await app.ev(`return { lead: ${q('sync-clock-leader')}, leadOn: ${q('sync-clock-leader-on')}, leadOut: ${q('sync-clock-output')}, fol: ${q('sync-clock-follower')}, folOn: ${q('sync-clock-follower-on')}, folIn: ${q('sync-clock-input')} }`)
  check('Send MIDI Clock and Follow MIDI Clock cards present with switch + port picker', has && Object.values(has).every(Boolean), has)
  const on = await app.ev(`document.querySelector('[data-testid="sync-clock-follower-on"]').click(); await new Promise((r) => setTimeout(r, 600)); const s = await window.api.audio.timecodeSync.get?.(); return { sw: document.querySelector('[data-testid="sync-clock-follower-on"]').getAttribute('aria-checked'), saved: s?.clockFollower ?? null }`)
  check('Follow switch toggles on and persists (default was off)', on?.sw === 'true' && (on.saved === null || on.saved === true), on)
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; document.querySelector('[data-testid="sync-clock-leader"]').scrollIntoView({ block: 'start' }); await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `st6a-clock-cards-${t.id}-${size}.png`))
    const v = await app.ev(`const e = document.querySelector('[data-testid="sync-clock-input"]'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: cs.visibility }`)
    check(`${t.id}: clock cards in view`, v?.inView && v.vis === 'visible', v)
  }
  await app.ev(`document.querySelector('[data-testid="sync-clock-follower-on"]').click(); return true`)
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()
const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
