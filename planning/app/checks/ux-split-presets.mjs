// check: oneoff owner=ux-split-presets retire-after=never
// UX-shared-timeline-visuals-b cp4: Video preview/timeline split presets (viewer-large vs timeline-large). Run via planning/hw.ps1 check.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
let app
const keep = []
try {
  app = await startFresh({ port: 9373, env: {} })
  const f = await app.makeProject({ name: 'ux-split', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
  const t = (await app.targets())[0]
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  ws.send(JSON.stringify({ id: 1, method: 'Emulation.setDeviceMetricsOverride', params: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false } }))
  keep.push(ws)
  await new Promise((r) => setTimeout(r, 800))
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
  for (const preset of ['viewer-large', 'timeline-large']) {
    const r = await app.ev(`const s = document.querySelector('select.split-preset'); if (!s) return { found: false };
      const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(preset)}); s.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 800));
      const tl = document.querySelector('.region.bottom'); const sel = document.querySelector('select.split-preset');
      return { found: true, value: sel.value, bottomH: tl ? Math.round(tl.getBoundingClientRect().height) : null }`)
    rec(`preset ${preset} applied`, r.found && r.value === preset, r)
    await app.shot(path.join(shotsDir, `ux-split-${preset}.png`))
    globalThis[preset] = r.bottomH
  }
  rec('timeline-large taller than viewer-large', globalThis['timeline-large'] > globalThis['viewer-large'], { viewer: globalThis['viewer-large'], timeline: globalThis['timeline-large'] })
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-split-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
