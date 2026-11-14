// check: oneoff owner=ux-music-automation-shot retire-after=never
// UX-fidelity-music-i cp1: a music project whose section carries a volume and a pan curve (written to a project file, opened the way a user
// opens one; no production hook) -> the arrangement shows read-only automation lanes. PNG: planning/reports/fidelity/music-automation.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-automation-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('automation.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const music = starterMusicSection({})
  const sr = music.sampleRate ?? 48000
  const e = { k: 'linear' }
  music.automation = [
    { id: 'auto-vol', prop: 'volume', target: music.tracks[0].id, anchor: 'absolute', points: [{ pos: 0, v: -12, e }, { pos: sr * 3, v: 0, e }, { pos: sr * 6, v: -6, e }, { pos: sr * 10, v: -18, e }] },
    { id: 'auto-pan', prop: 'pan', target: music.tracks[1].id, anchor: 'absolute', points: [{ pos: 0, v: -1, e }, { pos: sr * 5, v: 1, e }, { pos: sr * 10, v: 0, e }] }
  ]
  project.music = music
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  const sw = await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); const i = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim())); i?.click(); return 'menu:' + !!i + ':' + [...document.querySelectorAll('[role^="menuitem"]')].map((x) => x.textContent.trim()).join('|') } window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Digit2', ctrlKey: true, altKey: true, bubbles: true })); return 'key'`)
  console.log('studio switch', sw)
  await wait(2500)
  const info = await app.ev(`return { lanes: document.querySelectorAll('[data-testid="arr-automation-lane"]').length, lines: [...document.querySelectorAll('[data-testid="arr-automation-line"]')].map((l) => (l.getAttribute('points') || '').length), props: [...document.querySelectorAll('[data-testid="arr-automation-lane"]')].map((l) => l.getAttribute('data-prop')) }`)
  log(info.lanes === 2 && info.lines.every((n) => n > 20), 'two automation lanes with polylines', info)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'music-automation.png'))
} catch (err) { log(false, 'automation shot', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
