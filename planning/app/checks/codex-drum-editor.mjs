// check: oneoff owner=codex-drum-editor retire-after=never
// DAW-D12b cp3 in-app check: Drum rack tab. New music project, add a drum track and a pattern, add a kick row, Space switches
// step 1 on, R twice sets ratchet 3 on step 1; Ctrl+S saves; the app reopens the file and the step still reads on, ratchet 3.
// Also takes a screenshot of the drum rack into planning/app/shots/. Run via planning/hw.ps1 check after `npm run build`.
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-drum-'))
mkdirSync(scratch, { recursive: true })
const file = path.join(scratch, 'drum.montage.json')
const out = {}
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const keyOn = (sel, k, extra = '', ms = 500) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('no focus target for key ' + ${JSON.stringify(k)})
  el.focus()
  el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const stepAttrs = (index) => app.ev(`
  const el = document.querySelector('[data-testid="drum-step"][data-index="${index}"]')
  return el ? { on: el.dataset.on, ratchet: el.dataset.ratchet, probability: el.dataset.probability, velocity: el.dataset.velocity } : null`)
const text = (sel) => app.ev(`return document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`)

try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="lower-tab-drums"]', 700)
  await click('[data-testid="drum-add-track"]', 500)
  await click('[data-testid="drum-new-pattern"]', 500)
  await click('[data-testid="drum-add-row"]', 500)
  out.rows = await app.ev(`return document.querySelectorAll('[data-testid="drum-step"][data-index="0"]').length`)
  out.step1Before = await stepAttrs(0)
  await keyOn('[data-testid="drum-step"][data-index="0"]', ' ', '', 600)
  out.afterSpace = await stepAttrs(0)
  await keyOn('[data-testid="drum-step"][data-index="0"]', 'r', '', 400)
  await keyOn('[data-testid="drum-step"][data-index="0"]', 'r', '', 600)
  out.afterRatchet = await stepAttrs(0)
  // The sticky mixer covers the bottom of the workspace (pre-existing, every lower tab): bring the lower panel to the top, then check the editor is on top.
  out.visibleAfterScroll = await app.ev(`
    document.querySelector('[data-testid="lower-panel"]').scrollIntoView({ block: 'start' })
    await new Promise((r) => setTimeout(r, 500))
    const drums = document.querySelector('[data-testid="drum-editor"]')
    const b = drums.getBoundingClientRect()
    const top = document.elementFromPoint(b.left + 40, b.top + 20)
    return { drumsTop: Math.round(b.top), onTop: !!top && drums.contains(top) }`)
  await app.shot(path.join(shotsDir, 'codex-drum-editor.png'))
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  await app.open(file, { music: true })
  await wait(1500)
  await click('[data-testid="lower-tab-drums"]', 700)
  out.afterReopen = await stepAttrs(0)
  out.reopenedRows = await app.ev(`return document.querySelectorAll('[data-testid="drum-step"][data-index="0"]').length`)
  out.statusError = await text('[data-testid="drum-error"]')
  out.ok = out.visibleAfterScroll?.onTop === true && out.savedFile && out.afterSpace?.on === '1' && out.afterRatchet?.ratchet === '3' && out.afterReopen?.on === '1' && out.afterReopen?.ratchet === '3'
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
