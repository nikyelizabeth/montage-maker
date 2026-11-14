// check: oneoff owner=daw-frozen-mixer retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// DAW-D16c cp1: a frozen instrument track shows the Frozen badge + Unfreeze on its Mixer strip; Unfreeze restores it.
// Run (after npm run build): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-frozen-mixer.mjs
const size = '1280x800', scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-frozen-mixer-')), file = path.join(scratch, 'frozen.montage.json')
const app = await startFresh({ port: 9413, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVEAS_PATH: file } })
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async (body, n = 60) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(150) } return null }
const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
const count = t => app.ev(`return document.querySelectorAll('[data-testid="${t}"]').length`)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
  await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
  await click('midi-new-clip'); await click('midi-add-note'); await click('midi-add-note')
  check('no Frozen badge before Freeze', (await count('mixer-frozen-badge')) === 0)
  const strips0 = await count('mixer-strip')
  await wait(3000)
  await click('instrument-freeze-btn')
  const shown = await poll(`return !!document.querySelector('[data-testid="mixer-frozen-badge"]')`, 100)
  if (!shown) console.log('diag', JSON.stringify(await app.ev(`return { strips: document.querySelectorAll('[data-testid="mixer-strip"]').length, pianoBadge: !!document.querySelector('[data-testid="instrument-frozen-badge"]'), alerts: [...document.querySelectorAll('[role="alert"],[role="status"]')].map(e=>e.textContent).join(' | '), types: [...document.querySelectorAll('[data-testid="mixer-strip"]')].map(s=>s.dataset.trackType) }`)))
  check('Frozen badge shows on the Mixer strip after Freeze', shown)
  await app.ev(`document.querySelector('[data-testid="mixer-frozen"]')?.scrollIntoView({block:'center'});return true`)
  await app.shot(path.join(shotsDir, 'daw-frozen-mixer-1280x800.png'))
  await click('mixer-unfreeze')
  const gone = await poll(`return !document.querySelector('[data-testid="mixer-frozen-badge"]')`, 60)
  check('Unfreeze removes the badge', gone)
  check('Unfreeze offers Freeze again', !!(await poll(`return !!document.querySelector('[data-testid="instrument-freeze-btn"]')`)))
  check('Unfreeze removes the stand-in audio strip (one fewer audio strip)', (await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)) === strips0)
} catch (error) { check('harness completed', false, { error: String(error) }); await app.shot(path.join(shotsDir, 'daw-frozen-mixer-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
