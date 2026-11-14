// check: oneoff owner=ux-music-bottom-editor-shot retire-after=never
// UX-music-bottom-editor-shot cp1: Music > Edit with a MIDI clip and notes at 1440x900.
// PNG: planning/reports/fidelity/music-bottom-editor.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-bottom-editor-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('views.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  project.music = starterMusicSection({})
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
  await wait(2500)
  const res = await app.ev(`
    document.querySelector('[data-testid="music-view-edit"]')?.click()
    await new Promise((r) => setTimeout(r, 600))
    document.querySelector('[data-testid="midi-new-clip"]')?.click()
    await new Promise((r) => setTimeout(r, 600))
    for (let i = 0; i < 6; i++) { document.querySelector('[data-testid="midi-add-note"]')?.click(); await new Promise((r) => setTimeout(r, 200)) }
    const sep = document.querySelector('[data-testid="lower-panel"] [role="separator"]')
    if (sep) { sep.focus(); for (let i = 0; i < 14; i++) { sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); await new Promise((r) => setTimeout(r, 40)) } }
    await new Promise((r) => setTimeout(r, 500))
    const sc = document.querySelector('[data-testid="piano-scroll"]'); if (sc) sc.scrollTop = 64 * 20
    const lb = document.querySelector('.lower-body'); if (lb) lb.scrollTop = 130
    await new Promise((r) => setTimeout(r, 500))
    return {
      notes: document.querySelectorAll('[data-testid="piano-note"]').length,
      keys: document.querySelectorAll('.piano-key').length,
      vel: document.querySelectorAll('[data-testid="piano-vel-bar"]').length
    }`)
  log(true, 'edit with clip', res)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'music-bottom-editor.png'))
} catch (err) { log(false, 'bottom editor shot', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
