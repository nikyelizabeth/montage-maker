// check: oneoff owner=ui-gallery retire-after=never
// UI library gallery check: screenshots per theme/density/reduce-motion, text-clip scan, Fader/Knob keyboard assertions.
// Run after `npm run build` via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ui-gallery.mjs
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const port = 9378
const data = path.join(tmpdir(), 'mm-h1', `uigal-${Date.now()}`)
mkdirSync(data, { recursive: true })
const shots = path.join(repo, 'planning', 'app', 'shots')
mkdirSync(shots, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_TEST_GALLERY: 'ui' }
const child = spawn(path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe'), ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })

async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page' && x.url.includes('view=ui-gallery'))
      if (t) return t
    } catch { /* not up */ }
    await wait(1000)
  }
  throw new Error('ui gallery window not found')
}

const results = { failures: [] }
const expect = (name, ok, detail) => { results[name] = detail; if (!ok) results.failures.push(`${name}: ${JSON.stringify(detail)}`) }
try {
  const t = await target()
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
  const shot = async (name) => {
    await wait(500)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(path.join(shots, `ui-gallery-${name}.png`), Buffer.from(s.result.data, 'base64'))
  }
  const set = (label, v) => ev(`const l=[...document.querySelectorAll('.ug-head label')].find(x=>x.textContent===${JSON.stringify(label)}); const s=document.getElementById(l.htmlFor); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change',{bubbles:true}));`)
  const view = (w, h, dpr = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false })
  const clip = () => ev(`
    const out=[]
    for (const el of document.querySelectorAll('.ug *')) {
      if (el.classList.contains('ug') || ['INPUT','SELECT','TEXTAREA','OPTION','CANVAS','svg','path'].includes(el.tagName)) continue
      const cs=getComputedStyle(el)
      if (cs.display==='none' || cs.visibility==='hidden' || !el.offsetParent && cs.position!=='fixed') continue
      const r=el.getBoundingClientRect(); if (r.width===0) continue
      if (!(el.textContent||'').trim()) continue // decorative (animated bars, thumbs): only text can be clipped
      const hides=cs.overflowX!=='visible'
      if (hides && el.scrollWidth>el.clientWidth+1 && !el.matches('[role=toolbar],.ug-body,.ug-row')) out.push((el.className||el.tagName)+': '+(el.textContent||'').slice(0,40))
      if (cs.textOverflow==='ellipsis' && el.scrollWidth>el.clientWidth+1) out.push('ellipsis '+(el.className||el.tagName))
    }
    return out`)
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })

  expect('mounted', (await ev(`return document.querySelectorAll('.ug').length`)) === 1, 'ui-gallery rendered')
  const configs = [
    ['dark-comfortable', 'dark', 'purple', 'comfortable', 'off', 1280, 720],
    ['light-comfortable', 'light', 'purple', 'comfortable', 'off', 1280, 720],
    ['dark-teal-compact', 'dark', 'teal', 'compact', 'off', 1280, 720],
    ['light-orange-reduce', 'light', 'orange', 'comfortable', 'on', 1920, 1080]
  ]
  results.clip = {}
  for (const [name, th, ac, de, rm, w, h] of configs) {
    await view(w, h)
    await set('Theme', th); await set('Accent', ac); await set('Density', de); await set('Reduce motion', rm)
    await wait(300)
    const c = await clip()
    results.clip[name] = c
    if (c.length) results.failures.push(`text-clip ${name}: ${JSON.stringify(c)}`)
    await shot(name)
  }
  // 200% scale (device pixel ratio 2) at a small window
  await view(1280, 720, 2)
  const c2 = await clip(); results.clip['dpr2'] = c2
  if (c2.length) results.failures.push(`text-clip dpr2: ${JSON.stringify(c2)}`)
  await shot('dpr2')
  await view(1280, 720, 1)

  const key = async (k, shift = false) => {
    const mod = shift ? 8 : 0
    const vk = { ArrowUp: 38, ArrowDown: 40, Home: 36, End: 35, Enter: 13, Escape: 27, ArrowRight: 39 }[k] ?? 0
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, modifiers: mod, windowsVirtualKeyCode: vk })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, modifiers: mod })
    await wait(80)
  }
  const sliderVal = (label) => ev(`return document.querySelector('[role=slider][aria-label=${JSON.stringify(label)}]').getAttribute('aria-valuetext')`)
  const focus = (label) => ev(`document.querySelector('[role=slider][aria-label=${JSON.stringify(label)}]').focus()`)

  await focus('Fader')
  const f0 = await sliderVal('Fader')
  await key('ArrowUp'); const f1 = await sliderVal('Fader')
  await key('ArrowDown'); await key('ArrowDown'); const f2 = await sliderVal('Fader')
  await key('End'); const fEnd = await sliderVal('Fader')
  await key('Home'); const fHome = await sliderVal('Fader')
  await key('Enter'); const fReset = await sliderVal('Fader')
  expect('fader', f0 === '0.0 dB' && f1 !== f0 && f2 !== f1 && fEnd !== fHome && fReset === f0, { f0, f1, f2, fEnd, fHome, fReset })

  await focus('Knob')
  const k0 = await sliderVal('Knob')
  await key('ArrowUp'); const k1 = await sliderVal('Knob')
  await key('ArrowUp', true); const k2 = await sliderVal('Knob')
  await key('Home'); const kHome = await sliderVal('Knob')
  await key('End'); const kEnd = await sliderVal('Knob')
  await key('Enter'); const kReset = await sliderVal('Knob')
  expect('knob', k0 === '50' && k1 === '51' && Number(k2) > Number(k1) && Number(k2) < 52 && kHome === '0' && kEnd === '100' && kReset === '50', { k0, k1, k2, kHome, kEnd, kReset })

  // Toolbar arrows move focus; dialog opens with focus inside and Escape closes it.
  await ev(`document.querySelector('[role=toolbar] button[tabindex="0"]').focus()`)
  await key('ArrowRight')
  expect('toolbarArrow', (await ev(`return document.activeElement.getAttribute('aria-label')`)) === 'Beta', 'Beta focused after ArrowRight')
  await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Open dialog').click()`)
  await wait(200)
  expect('dialogOpen', (await ev(`return !!document.querySelector('[role=dialog]') && document.querySelector('[role=dialog]').contains(document.activeElement)`)) === true, 'focus inside dialog')
  await shot('dialog')
  await key('Escape')
  expect('dialogEsc', (await ev(`return !document.querySelector('[role=dialog]')`)) === true, 'dialog closed by Escape')
  ws.close()
} catch (e) {
  results.error = String(e)
  results.failures.push(String(e))
} finally {
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
}
results.pass = results.failures.length === 0
console.log(JSON.stringify(results, null, 1))
process.exit(results.pass ? 0 : 1)
