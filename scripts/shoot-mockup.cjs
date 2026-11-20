// Shoots an HTML mockup board into PNGs next to it, for every state x theme x size.
// Usage: npm run mockup:shoot -- <board.html> <state1,state2,...> [theme1,theme2,...] [WxH,WxH,...]
// The board reads ?state=<state>&theme=<theme>. Output: <board>-<state>-<theme>-<W>x<H>.png. Offscreen window, no focus stealing.
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !/electron(\.exe)?$/i.test(a) && !a.endsWith('shoot-mockup.cjs'))
const [board, statesArg, themesArg = 'mirage,light', sizesArg = '1366x768,1920x1080'] = args
// Optional --out=<file.png>: exact output path for a single shot (one state, one theme, one size), e.g. a concept board PNG.
const outArg = process.argv.find((a) => a.startsWith('--out='))?.slice(6)
if (outArg && (statesArg.includes(',') || themesArg.includes(',') || sizesArg.includes(',') || !/\.png$/i.test(outArg))) {
  console.error('--out=<file.png> needs exactly one state, one theme and one size')
  process.exit(2)
}
if (!board || !statesArg) {
  console.error('usage: npm run mockup:shoot -- <board.html> <states> [themes] [sizes]')
  process.exit(2)
}
const file = path.resolve(board)
const base = file.replace(/\.html?$/i, '')
app.disableHardwareAcceleration()
app.on('window-all-closed', () => {}) // one window per shot: closing it must not quit before the next one
app.whenReady().then(async () => {
  let n = 0
  for (const size of sizesArg.split(',')) {
    const [w, h] = size.split('x').map(Number)
    for (const theme of themesArg.split(',')) {
      for (const state of statesArg.split(',')) {
        const win = new BrowserWindow({ width: w, height: h, show: false, useContentSize: true, webPreferences: { offscreen: true } })
        const url = `${pathToFileURL(file).href}?state=${encodeURIComponent(state)}&theme=${encodeURIComponent(theme)}`
        for (let i = 0; i < 3; i++) {
          try {
            await win.loadURL(url)
            break
          } catch (e) {
            if (i === 2) throw e
            await new Promise((r) => setTimeout(r, 300))
          }
        }
        await new Promise((r) => setTimeout(r, 400))
        const img = await win.webContents.capturePage()
        fs.writeFileSync(outArg ? path.resolve(outArg) : `${base}-${state}-${theme}-${w}x${h}.png`, img.toPNG())
        win.destroy()
        n++
      }
    }
  }
  console.log(`mockup shots written: ${n}`)
  app.quit()
}).catch((e) => {
  console.error('mockup shoot failed:', e?.message ?? e)
  app.exit(1)
})
