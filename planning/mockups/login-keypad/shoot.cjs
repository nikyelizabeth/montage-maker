// Shoots login-keypad.html into PNGs (states x themes x sizes). Run: npx electron planning/mockups/login-keypad/shoot.cjs
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const dir = __dirname
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    for (const theme of ['mirage', 'light']) {
      for (const state of ['launch', 'pad', 'wrong', 'user']) {
        const win = new BrowserWindow({ width: w, height: h, show: false, useContentSize: true, webPreferences: { offscreen: true } })
        await win.loadFile(path.join(dir, 'login-keypad.html'), { query: { state, theme } })
        await new Promise((r) => setTimeout(r, 400))
        const img = await win.webContents.capturePage()
        fs.writeFileSync(path.join(dir, `login-keypad-${state}-${theme}-${w}x${h}.png`), img.toPNG())
        win.destroy()
      }
    }
  }
  console.log('mockup shots written')
  app.quit()
})
