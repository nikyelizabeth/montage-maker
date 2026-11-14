// check: oneoff owner=mx4b-pan-law-ui retire-after=never
// MX-4b cp1 in-app check: the Pan law choice on the Mixer master strip (default -3, set -6, undo, redo) + screenshot.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mx4b-pan-law-ui.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const out = {}
const app = await startFresh({ port: 9382, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const val = () => app.ev(`const s = document.querySelector('[data-testid="mixer-pan-law"]'); return s ? s.value : null`)
const pick = (v) => app.ev(`const s = document.querySelector('[data-testid="mixer-pan-law"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, '${v}'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return s.value`)
const key = (k) => app.ev(`document.activeElement && document.activeElement.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.initial = await val()
  out.options = await app.ev(`return [...document.querySelectorAll('[data-testid="mixer-pan-law"] option')].map((o) => o.textContent)`)
  out.afterSet = await pick('-6')
  await app.shot(path.join(shotsDir, 'mx4b-pan-law-ui.png'))
  await key('z')
  out.afterUndo = await val()
  await key('y')
  out.afterRedo = await val()
  out.pass = {
    defaultMinus3: out.initial === '-3',
    fourChoices: out.options?.length === 4 && out.options[1] === '-3 dB (as before)',
    setMinus6: out.afterSet === '-6',
    undoRestores: out.afterUndo === '-3',
    redoReapplies: out.afterRedo === '-6'
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
