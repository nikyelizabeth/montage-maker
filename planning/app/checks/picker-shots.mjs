// check: oneoff owner=picker-shots retire-after=never
// Picker window (pickerHtml) screenshots: mirage (dark) and light at 1440x900 and 1440x2000, from the REAL generated HTML.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/picker-shots.mjs
// Writes planning/app/shots/picker-{dark,light}-{900,2000}.png. Uses only a temp folder for the throwaway Electron main file.
import '../../../test/ts-hooks.mjs'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const { pickerHtml } = await import('../../../src/main/pickerPage.ts')
const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const out = path.resolve('planning/app/shots')
const tmp = path.join(os.tmpdir(), 'mm-picker-shots')
fs.rmSync(tmp, { recursive: true, force: true })
fs.mkdirSync(tmp, { recursive: true })
const entry = (displayName, isAdmin, lastUsed) => ({ id: displayName.toLowerCase(), displayName, isAdmin, lastUsed, location: undefined })
const html = pickerHtml([entry('Nick', true, 3), entry('Ann', false, 2), entry('Ben', false, 1)], { offerAuto: false, add: 'admin', guest: true, version: '1.6.9' })
fs.writeFileSync(path.join(tmp, 'page.html'), html)
fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'picker-shots', main: 'main.js' }))
fs.writeFileSync(path.join(tmp, 'main.js'), `
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const note = (m) => fs.appendFileSync(path.join(__dirname, 'log.txt'), m + '\\n')
app.whenReady().then(async () => {
  try {
    const html = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8')
    const w = new BrowserWindow({ show: true, x: 0, y: 0, width: 1440, height: 900, useContentSize: true, frame: false, webPreferences: { sandbox: true, javascript: false } })
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
    w.webContents.debugger.attach('1.3')
    for (const [h, hn] of [[900, '900'], [2000, '2000']]) {
      for (const theme of ['dark', 'light']) {
        note('start ' + theme + hn)
        // The emulated device metrics give the page the full height even when the window is taller than the screen.
        await w.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1440, height: h, deviceScaleFactor: 1, mobile: false })
        await w.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] })
        await wait(600)
        const s = await w.webContents.debugger.sendCommand('Page.captureScreenshot', { format: 'png', fromSurface: true })
        fs.writeFileSync(path.join(process.env.MM_OUT, 'picker-' + theme + '-' + hn + '.png'), Buffer.from(s.data, 'base64'))
        note('saved')
      }
    }
  } catch (e) { note('ERR ' + e) }
  app.quit()
})
`)
const env = { ...process.env, MM_OUT: out }
delete env.ELECTRON_RUN_AS_NODE
const r = spawnSync(electron, [tmp], { env, timeout: 90000, stdio: 'inherit' })
console.log('electron exit', r.status, r.signal, r.error ? String(r.error) : '')
for (const t of ['dark', 'light']) for (const h of ['900', '2000']) {
  const f = path.join(out, `picker-${t}-${h}.png`)
  console.log(fs.existsSync(f) ? 'PASS' : 'FAIL', 'shot', path.basename(f))
}
process.exit(r.status === 0 ? 0 : 1)
