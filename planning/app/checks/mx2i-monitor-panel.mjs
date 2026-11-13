// MX2i cp3b: Monitoring panel in the mixer Tools area. Checks: panel shown with the musicStudio flag, Dim switch round-trips
// through main (audio:monitor:set -> state), a cue mix gets an output pair and keeps the hearing limiter on, talkback
// "Talk" is disabled until a mic is chosen, Ctrl K finds the monitoring commands, shots in every theme. Fresh isolated profile.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx2i-monitor-panel.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const app = await startFresh({ port: 9386, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const out = {}
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.panel = await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1200)); const p = document.querySelector('[data-testid="monitor-panel"]'); p?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); const r = p?.getBoundingClientRect(); return p ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), winW: innerWidth, winH: innerHeight } : 'no panel'`)
  out.before = await app.ev(`return (await window.api.audio.monitor.get())?.state?.section?.dim`)
  out.dim = await app.ev(`document.querySelector('[data-testid="monitor-dim"]').click(); await new Promise((r) => setTimeout(r, 800)); const m = await window.api.audio.monitor.get(); return { main: m?.state?.section?.dim, aria: document.querySelector('[data-testid="monitor-dim"]').getAttribute('aria-checked') }`)
  out.cue = await app.ev(`const s = document.querySelector('[data-testid="monitor-cue-out"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, '2'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800)); const m = await window.api.audio.monitor.get(); const c = m?.state?.cues?.[0]; return { outL: c?.outL, outR: c?.outR, limiter: c?.limiter, ceilingDb: c?.ceilingDb, shown: s.value }`)
  out.talkDisabled = await app.ev(`return document.querySelector('[data-testid="monitor-talk"]')?.disabled`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `mx2i-monitor-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  out.ctrlK = await app.ev(`document.body.focus(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const i = document.querySelector('input[role="combobox"]'); if (!i) return 'no search input'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'speakers'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const items = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 50)); set.call(i, 'talkback'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const tb = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 50)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return { speakers: items.slice(0, 4), talkback: tb.slice(0, 3) }`)
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
