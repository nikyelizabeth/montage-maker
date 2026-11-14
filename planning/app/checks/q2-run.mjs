// check: regression owner=q2-run retire-after=never
// Q2: preview quality switch. Run: node planning/app/checks/q2-run.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let app
try {
  app = await startFresh({ port: 9372 })
  const f = await app.makeProject({ name: 'q2', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { kind: 'video', width: 1280, height: 720, naturalDuration: 3 } }] })
  await app.open(f)
  await sleep(4000)
  const read = () => app.ev(`
const sel = document.querySelector('select[aria-label="Preview quality"]');
const c = document.querySelector('canvas');
return { value: sel?.value ?? null, options: sel ? [...sel.options].map((o) => o.text) : null, canvas: c ? [c.width, c.height] : null, badge: !!document.querySelector('.proxy-badge'), stored: localStorage.getItem('mm-preview-quality') };`)
  const choose = (v) => app.ev(`
const sel = document.querySelector('select[aria-label="Preview quality"]');
const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
set.call(sel, ${JSON.stringify(v)});
sel.dispatchEvent(new Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 600));
return true;`)
  for (let i = 0; i < 30 && !(await read()).badge; i++) await sleep(1000)
  const d = { ...(await read()), prep: await app.ev(`return window.__mmPreview?.state?.preparing ?? window.__mmPreview?.getState?.()?.preparing ?? null`) }
  rec('control present with four choices', d.options?.length === 4, d)
  rec('badge shows on a proxied clip', d.badge === true, d)
  const sizes = {}
  for (const v of ['full', 'half', 'quarter']) {
    await choose(v)
    sizes[v] = (await read()).canvas
    await app.shot(path.join(shotsDir, `q2-${v}.png`))
  }
  rec('canvas width full > half > quarter', sizes.full[0] > sizes.half[0] && sizes.half[0] > sizes.quarter[0], sizes)
  await choose('auto')
  const a = await read()
  rec('auto starts at full size and is remembered', a.value === 'auto' && a.canvas[0] === sizes.full[0] && a.stored === 'auto', a)
  await choose('quarter')
  await app.open(f)
  await sleep(3000)
  const r = await read()
  rec('choice remembered after restart', r.value === 'quarter' && r.canvas[0] === sizes.quarter[0], r)
  await app.shot(path.join(shotsDir, 'q2-restart.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'q2-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
