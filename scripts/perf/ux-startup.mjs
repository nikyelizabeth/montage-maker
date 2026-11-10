// Hardware-locked entry: planning/hw.ps1 check planning/app/checks/ux-speed-budgets.mjs
// Process-cold, warm OS cache; never describes these runs as post-reboot cold.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export async function measureUx({ startFresh, wait, shotsDir }) {
const port = 9493
const result = { measuredAt: new Date().toISOString(), cache: 'warm OS cache; new Electron process each run', machine: os.cpus()[0].model, runs: [] }
let setup, child, ws
let serial = 0
const pending = new Map()
async function send(method, params = {}) {
  const id = ++serial
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)) }, 10000)
    pending.set(id, (m) => { clearTimeout(timer); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result) })
    ws.send(JSON.stringify({ id, method, params }))
  })
}
async function ev(body) {
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result?.value
}
async function until(body) {
  const end = Date.now() + 30000
  while (Date.now() < end) { if (await ev(body)) return; await wait(25) }
  throw new Error(`Readiness timeout: ${body}; DOM: ${await ev('return document.body.innerText.slice(0,1800)')}`)
}
function stop() {
  ws?.close(); ws = null
  if (child?.pid) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
  child = null
}
try {
  setup = await startFresh({ port, env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_TEST_WINDOW_MODE: 'background' } })
  const file = await setup.makeProject({ name: 'ux-speed-fixture', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await setup.ev(`const s = await window.api.getSettings(); await window.api.setSettings({...s, ui: {...s.ui, launch: {mode:'home', workspace:'montage'}}}); return true`)
  result.data = setup.data
  result.fixture = file
  await setup.ev('window.close(); return true').catch(() => {})
  await wait(1500)
  await setup.stop()
  for (let run = 1; run <= 3; run++) {
    const runFile = path.join(setup.work, `ux-speed-${run}.montage.json`)
    const mediaId = `uxspeed${run}`
    writeFileSync(runFile, readFileSync(file, 'utf8').replaceAll('h1m0', mediaId))
    const t0 = performance.now()
    child = spawn(path.resolve('node_modules/electron/dist/electron.exe'), ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'], {
      env: { ...process.env, MONTAGE_USER_DATA: setup.data, MM_TEST_HOOKS: '1', MM_TEST_OPEN_PATH: runFile, MM_TEST_WINDOW_MODE: 'background', MM_TEST_WINDOW_SIZE: '1440x900' }, stdio: 'ignore', windowsHide: true
    })
    const end = Date.now() + 30000
    while (!ws && Date.now() < end) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(500) })).json()
        const page = targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
        if (page) {
          const socket = new WebSocket(page.webSocketDebuggerUrl)
          await new Promise((r, j) => { socket.onopen = r; socket.onerror = j })
          ws = socket
          ws.onmessage = (e) => { const m = JSON.parse(e.data); const cb = pending.get(m.id); if (cb) { pending.delete(m.id); cb(m) } }
        }
      } catch { /* process starting */ }
      if (!ws) await wait(25)
    }
    if (!ws) throw new Error('No app DevTools target')
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await until(`const t=document.querySelector('[data-tile="me"]'); if(t){t.click();} return !!document.querySelector('.hub-view [data-hub="new-video"]:not(:disabled)') && !document.querySelector('[role="dialog"], .modal');`)
    await ev(`await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return true`)
    const homeMs = Math.round(performance.now() - t0)
    const homeShot = await send('Page.captureScreenshot', { format: 'png' })
    mkdirSync(shotsDir, { recursive: true })
    writeFileSync(path.join(shotsDir, `ux-speed-home-${run}.png`), Buffer.from(homeShot.data, 'base64'))
    // Exercise a Home command and assert its menu opens: proof React handlers are attached.
    await ev(`const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='File'); if(!b) throw Error('No File menu'); b.click(); return true`)
    await until(`return [...document.querySelectorAll('[role="menuitem"],button')].some(x=>x.textContent.trim().startsWith('Open') && x.getBoundingClientRect().width>0)`)
    const openMs = await ev(`
const b=[...document.querySelectorAll('[role="menuitem"],button')].find(x=>x.textContent.trim().startsWith('Open') && x.getBoundingClientRect().width>0);
const t=performance.now(); b.click();
const end=t+30000;
while(performance.now()<end){
 const p=window.__mmPreview?.project;
 if(p?.media?.[0]?.id===${JSON.stringify(mediaId)} && document.querySelector('.hub-view')===null && document.querySelector('canvas') && !document.querySelector('[role="dialog"],.modal')){
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return Math.round(performance.now()-t);
 }
 await new Promise(r=>setTimeout(r,10));
}
throw Error('Project readiness timeout');`)
    const screenshot = await send('Page.captureScreenshot', { format: 'png' })
    mkdirSync(shotsDir, { recursive: true })
    writeFileSync(path.join(shotsDir, `ux-speed-project-${run}.png`), Buffer.from(screenshot.data, 'base64'))
    result.runs.push({ run, homeMs, openMs, viewport: await ev('return {width:innerWidth,height:innerHeight}') })
    console.log(JSON.stringify(result.runs.at(-1)))
    await ev('window.close(); return true').catch(() => {})
    await wait(1500)
    stop()
    await wait(500)
  }
  result.metrics = { 'ux.homeProcessColdWarmCacheMs': Math.max(...result.runs.map(r => r.homeMs)), 'ux.projectOpenMs': Math.max(...result.runs.map(r => r.openMs)) }
} catch (e) { result.error = String(e.stack ?? e); process.exitCode = 1 }
finally {
  stop(); await setup?.stop()
  mkdirSync(shotsDir, { recursive: true })
  writeFileSync(path.join(shotsDir, 'ux-speed-baseline.json'), JSON.stringify(result, null, 2) + '\n')
  if (result.metrics) writeFileSync(path.join(shotsDir, 'ux-speed-results.json'), JSON.stringify(result.metrics, null, 2) + '\n')
  console.log(JSON.stringify(result, null, 2))
}
}
