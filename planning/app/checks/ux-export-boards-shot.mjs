// check: oneoff owner=ux-export-boards-shot retire-after=never
// UX-export-normal-and-advanced-build checkpoint 4: render the signed-off HTML boards (planning/mockups/export-normal-advanced)
// inside the harness window (board CSS + boards.js injected over CDP; the app page is discarded) and shoot them as PNGs,
// so fidelity side-by-sides can compare board and app. Output: planning/app/shots/board-export-<view>-<studio>-<theme>-<w>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-boards-shot.mjs
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const dir = path.join(process.cwd(), 'planning', 'mockups', 'export-normal-advanced')
const css = readFileSync(path.join(dir, 'mockup.css'), 'utf8')
const js = readFileSync(path.join(dir, 'boards.js'), 'utf8')
const CASES = [
  ...['video', 'music', 'combined'].flatMap((studio) => ['normal', 'advanced'].map((view) => ({ view, studio, theme: 'mirage', variant: 'default', width: '1920' }))),
  { view: 'normal', studio: 'video', theme: 'hc', variant: 'default', width: '1920' },
  { view: 'normal', studio: 'video', theme: 'light', variant: 'custom', width: '1920' },
  { view: 'normal', studio: 'music', theme: 'light', variant: 'unavailable', width: '1920' },
  { view: 'normal', studio: 'combined', theme: 'mirage', variant: 'default', width: '1280' }
]
const app = await startFresh({ port: 9514, env: { MM_TEST_WINDOW_SIZE: '1920x1080' } })
let ok = true
try {
  await wait(1500)
  for (const c of CASES) {
    const search = `?theme=${c.theme}&width=${c.width}&studio=${c.studio}&variant=${c.variant}`
    const code = js.replace('new URLSearchParams(location.search)', `new URLSearchParams(${JSON.stringify(search)})`)
    const done = await app.ev(`
      document.documentElement.removeAttribute('data-skin'); document.documentElement.removeAttribute('data-theme'); document.documentElement.removeAttribute('data-contrast')
      document.head.innerHTML = '<meta charset="utf-8"><style>' + ${JSON.stringify(css)} + '</style>'
      document.body.className = ''
      document.body.innerHTML = '<div id="bar"></div><div id="frame" class="frame"></div>'
      ;(0, eval)(${JSON.stringify(code + `\nrender(${JSON.stringify(c.view)})`)})
      document.getElementById('bar').style.display = 'none'
      await new Promise((r) => setTimeout(r, 300))
      return !!document.querySelector('.dlg')`)
    const f = path.join(shotsDir, `board-export-${c.view}-${c.studio}-${c.theme}${c.variant === 'default' ? '' : `-${c.variant}`}-${c.width}.png`)
    await app.shot(f)
    console.log(done ? 'PASS' : 'FAIL', 'board rendered', f)
    ok &&= !!done
  }
} catch (e) {
  ok = false
  console.log('FAIL script error', String(e?.stack ?? e))
} finally {
  await app.stop()
  process.exit(ok ? 0 : 1)
}
