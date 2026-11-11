// DAW-E2 in-app check (isolated test instance): Music Studio -> Tools > Plugins..., Scan a test folder holding a stub
// plugin that crashes on scan, a file that is not a plugin and (when installed and MM_REAL_PLUGIN_TESTS=1) one real free plugin. The crashing stub
// must be listed as Quarantined with its reason, and the app must stay responsive during and after the scan.
// Needs: npm run build, npm run build:native. Run: npm run harness:plugins
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stubs = path.join(repo, 'native', 'audio-service', 'build', 'Release', 'scan-stubs')
const folder = mkdtempSync(path.join(os.tmpdir(), 'mm-e2-vst3-'))
copyFileSync(path.join(stubs, 'StubCRASH.vst3'), path.join(folder, 'Crashes On Scan.vst3'))
writeFileSync(path.join(folder, 'Not A Plugin.vst3'), 'text, not a plugin')
const real = path.join(process.env.CommonProgramFiles ?? '', 'VST3', 'MeldaProduction', 'Tools', 'MUtility.vst3')
const includeRealPlugin = process.env.MM_REAL_PLUGIN_TESTS === '1' && existsSync(real)
if (includeRealPlugin) copyFileSync(real, path.join(folder, 'MUtility.vst3'))
else console.log('SKIP real installed plugin check; enable with MM_REAL_PLUGIN_TESTS=1 (manager scheduled with owner OK; plugin must be installed)')

const size = '1280x800'
const app = await startFresh({ port: 9431, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(400)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click();return true`); await wait(1500)
  check('Tools > Plugins... opens the Plugin Browser', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  check('nothing is listed before Scan (no scan at open)', await poll(`return !!document.querySelector('[data-testid="plugin-empty"]')`, 20))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  // Responsive while scanning: the renderer answers and a timer keeps ticking.
  const t0 = Date.now()
  const ticks = await app.ev(`return await new Promise((r) => { let n = 0; const id = setInterval(() => { n++; if (n === 5) { clearInterval(id); r(n) } }, 50) })`, 5000)
  check('app responsive during the scan', ticks === 5 && Date.now() - t0 < 4000, { ms: Date.now() - t0 })
  const listed = await poll(`return document.querySelectorAll('[data-testid="plugin-row-quarantined"]').length >= 2`, 150)
  const rows = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim())`)
  check('crashing stub and non-plugin are listed as Quarantined', listed, rows)
  check('crash reason is shown', rows.some((r) => /Crashes On Scan\.vst3/.test(r) && /The scanner crashed while reading this plugin/.test(r)), rows)
  check('no-plugin reason is shown', rows.some((r) => /Not A Plugin\.vst3/.test(r) && /No plugin was found/.test(r)), rows)
  if (includeRealPlugin) check('a real plugin is listed as Ready', rows.some((r) => /MUtility/.test(r) && /Ready/.test(r)), rows)
  await app.ev(`document.querySelector('[data-testid="plugin-filter-quarantined"]')?.click();return true`); await wait(200)
  await app.ev(`document.querySelector('[data-testid="plugin-filter-all"]')?.click();return true`); await wait(200)
  await app.shot(path.join(shotsDir, `daw-e2-plugins-${size}.png`))
  await app.ev(`const i=document.querySelector('[data-testid="plugin-search"]');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'crash');i.dispatchEvent(new Event('input',{bubbles:true}));return true`); await wait(300)
  const filtered = await app.ev(`return document.querySelectorAll('[data-testid="plugin-list"] tbody tr').length`)
  check('search filters the list', filtered === 1, { filtered })
  check('app still responsive after the scan', (await app.ev(`return 1+1`)) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e2-plugins-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
