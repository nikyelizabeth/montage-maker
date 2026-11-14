// check: oneoff owner=mixer-zoom-probe-c retire-after=never
// FIX-mixer-fader-alignment-overflow-c: which CSS width rule keeps a fixed panel inside the window under the root zoom (uiScale)?
// Run: node planning/app/checks/mixer-zoom-probe-c.mjs   (after npm run build)
import { startFresh } from './lib/fresh.mjs'
const app = await startFresh({ port: 9395, env: { MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  const r = await app.ev(`
    const out = {}
    for (const z of ['1', '1.25', '1.5']) {
      document.documentElement.style.zoom = z === '1' ? '' : z
      const rules = { vw: 'width: min(960px, calc(100vw - 16px))', pct: 'width: min(960px, calc(100% - 16px))', insets: 'left: 8px; width: auto; max-width: 960px; margin-left: auto', dvw: 'width: min(960px, calc(100dvw - 16px))' }
      out[z] = {}
      for (const [k, css] of Object.entries(rules)) {
        const d = document.createElement('div'); d.style.cssText = 'position: fixed; top: 48px; right: 8px; height: 20px; ' + css
        document.body.appendChild(d); const b = d.getBoundingClientRect(); out[z][k] = [Math.round(b.left), Math.round(b.right)]; d.remove()
      }
      out[z].root = Math.round(document.getElementById('root').getBoundingClientRect().right)
    }
    document.documentElement.style.zoom = ''
    return out`)
  console.log(JSON.stringify(r))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
