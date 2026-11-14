// check: oneoff owner=ux-home-customize-drag-bg retire-after=never
// UX-home-customize-shots: light + mirage Customize at 1440 (± custom bg) + short drag-reorder GIF.
// Run (after npm run build):
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-customize-drag-bg.mjs
// Native dialog cannot pick a background in harness: plant the same sealed thumbs path homeBg:pick would write,
// then update layout metadata (localStorage) and reload so HubView loads via homeBg:read.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const planningDir = path.resolve(here, '..', '..')
const repoGuess = path.resolve(planningDir, '..')
const laneb = path.resolve(repoGuess, '..', 'montage-maker-laneb')
const repo = existsSync(path.join(laneb, 'out', 'renderer', 'index.html')) ? laneb : repoGuess
process.chdir(repo)
console.log('harness cwd', process.cwd())

const { startFresh, shotsDir, wait } = await import('./lib/fresh.mjs')
const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')

const SIZE = '1440x900'
const PORT = 9393
const outDir = path.join(shotsDir, 'home-customize')
mkdirSync(outDir, { recursive: true })

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}

const setTheme = (skin) =>
  `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const openCustomize = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hub = () => !!document.querySelector('.hub-view, [data-home-bar]');
const strip = (t) => (t || '').trim().replace(/^[●•✓\\s]+/, '');
if (!hub()) {
  const p = document.querySelector('.studio-bar .studio-pill');
  if (p) {
    p.click(); await sleep(400);
    const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => /^Home$/i.test(strip(e.textContent)));
    if (it) { it.click(); await sleep(1200); }
    else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }
}
const btn = document.querySelector('[data-hub="customize"]');
if (!btn) return { ok: false, reason: 'no customize button' };
if (btn.getAttribute('aria-pressed') !== 'true' && !document.querySelector('[data-hub="customize-panel"]')) {
  btn.click(); await sleep(500);
}
return {
  ok: !!document.querySelector('[data-hub="customize-panel"]'),
  sections: [...document.querySelectorAll('[data-hub-section]')].map((el) => el.getAttribute('data-hub-section')),
  bg: document.querySelector('.hub-view')?.getAttribute('data-hub-bg') || null
}`

async function pageWs(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
  const pages = targets.filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  const p = pages.find((t) => !/picker|#view|#popout|[?&]view=/i.test(t.url) && !/picker/i.test(t.title)) ?? pages[0]
  if (!p) throw new Error('no app window for capture')
  const ws = new WebSocket(p.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) pending.get(m.id)(m)
  }
  await new Promise((r, j) => {
    ws.onopen = r
    ws.onerror = () => j(new Error('DevTools connection failed'))
  })
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const i = ++id
      pending.set(i, resolve)
      ws.send(JSON.stringify({ id: i, method, params }))
    })
  return { ws, send }
}

async function shotKeep(port, file) {
  const { ws, send } = await pageWs(port)
  try {
    mkdirSync(path.dirname(file), { recursive: true })
    await send('Page.enable')
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    return existsSync(file)
  } finally {
    ws.close()
  }
}

function plantBackgroundJpg(dataDir, cacheKey, srcPng) {
  const thumbs = path.join(dataDir, 'thumbs')
  mkdirSync(thumbs, { recursive: true })
  const outJpg = path.join(thumbs, `custom-home-bg-${cacheKey}.jpg`)
  const enc = spawnSync(
    ffmpeg,
    ['-y', '-v', 'error', '-i', srcPng, '-frames:v', '1', '-q:v', '3', outJpg],
    { encoding: 'utf8', windowsHide: true }
  )
  if (enc.status !== 0 || !existsSync(outJpg)) {
    return { ok: false, err: (enc.stderr || '').slice(0, 400), outJpg }
  }
  return { ok: true, outJpg }
}

const dataDir = path.join(tmpdir(), `mm-home-custom-bg-${Date.now()}`, 'profile')
mkdirSync(dataDir, { recursive: true })

const fixtureCandidates = [
  path.join(shotsDir, 'fixtures', 'home-fidelity-continue.png'),
  path.join(shotsDir, 'fixtures', 'onboarding.png'),
  path.join(shotsDir, 'fixtures', 'home-fidelity-mirage.png')
]
const fixture = fixtureCandidates.find((f) => existsSync(f))
check('fixture image available', !!fixture, { fixture })

const app = await startFresh({
  port: PORT,
  data: dataDir,
  env: { MM_TEST_WINDOW_SIZE: SIZE, MM_FLAG_MUSIC_STUDIO: '1' }
})

let pass = true
try {
  await wait(800)
  const opened = await app.ev(openCustomize)
  check('customize panel open', opened?.ok === true, opened)

  for (const skin of ['light', 'mirage']) {
    await app.ev(setTheme(skin))
    const f = path.join(outDir, `home-customize-${skin}-1440.png`)
    const ok = await shotKeep(app.port, f)
    check(`shot customize ${skin} (default bg)`, ok && existsSync(f), { file: path.relative(repo, f) })
  }

  const cacheKey = 'harnessbg01'
  const planted = fixture ? plantBackgroundJpg(dataDir, cacheKey, fixture) : { ok: false, err: 'no fixture' }
  check('planted home-bg jpeg in thumbs', planted.ok === true, planted)

  const applied = await app.ev(`
const cacheKey = ${JSON.stringify(cacheKey)};
const keys = Object.keys(localStorage).filter((k) => k.startsWith('mm.homeLayout.'));
const key = keys[0] || 'mm.homeLayout.Tester';
let layout;
try { layout = JSON.parse(localStorage.getItem(key) || 'null'); } catch { layout = null; }
if (!layout || typeof layout !== 'object') {
  layout = {
    order: ['continue', 'create', 'recent', 'tools', 'bookmarks'],
    hidden: ['bookmarks'],
    createOrder: [],
    toolsOrder: [],
    hiddenBoxes: [],
    bookmarks: [],
    background: { source: 'default', fit: 'fill', dim: 40, blur: 0 }
  };
}
layout.background = { source: 'computer', cacheKey, fit: 'fill', dim: 35, blur: 0 };
localStorage.setItem(key, JSON.stringify(layout));
return { key, keys, source: layout.background.source, cacheKey: layout.background.cacheKey };
`)
  check('wrote layout background metadata', applied?.source === 'computer' && applied?.cacheKey === cacheKey, applied)
  // Reload so the in-memory homeLayout store re-reads localStorage (eval ends before navigation).
  await app.ev(`location.reload(); return true`).catch(() => {})
  await wait(2500)

  const reopened = await app.ev(openCustomize)
  check('customize reopened after bg', reopened?.ok === true, reopened)

  const bgState = await app.ev(`
const hub = document.querySelector('.hub-view');
const url = hub && getComputedStyle(hub).backgroundImage || '';
const read = await window.api.homeBgRead(${JSON.stringify(cacheKey)});
return {
  dataHubBg: hub?.getAttribute('data-hub-bg') || null,
  hasCustomClass: !!hub?.classList.contains('hub-view--custom-bg'),
  bgImageSet: /url\\(/i.test(url),
  readOk: typeof read === 'string' && read.startsWith('data:image')
}`)
  check('custom background active', bgState?.dataHubBg === 'computer' && bgState?.readOk === true, bgState)

  for (const skin of ['light', 'mirage']) {
    await app.ev(setTheme(skin))
    const f = path.join(outDir, `home-customize-${skin}-bg-1440.png`)
    const ok = await shotKeep(app.port, f)
    check(`shot customize ${skin} (custom bg)`, ok && existsSync(f), { file: path.relative(repo, f) })
  }

  // Short GIF: section order before → after one drag drop (tools onto create).
  const beforeOrder = await app.ev(`
return [...document.querySelectorAll('[data-hub-section]')].map((el) => el.getAttribute('data-hub-section'))
`)
  const gifFrames = []
  const f0 = path.join(outDir, 'drag-frame-00.png')
  if (await shotKeep(app.port, f0)) gifFrames.push(f0)

  const dragged = await app.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const src = document.querySelector('[data-hub-section="tools"]');
const dst = document.querySelector('[data-hub-section="create"]');
if (!src || !dst) return { ok: false, reason: 'missing section rows', hasSrc: !!src, hasDst: !!dst };
const dt = new DataTransfer();
src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
src.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
await sleep(400);
return {
  ok: true,
  order: [...document.querySelectorAll('[data-hub-section]')].map((el) => el.getAttribute('data-hub-section')),
  types: [...dt.types]
}`)
  check('drag reorder section once', dragged?.ok === true && Array.isArray(dragged?.order) && JSON.stringify(dragged.order) !== JSON.stringify(beforeOrder), {
    before: beforeOrder,
    after: dragged
  })

  const f1 = path.join(outDir, 'drag-frame-01.png')
  if (await shotKeep(app.port, f1)) gifFrames.push(f1)
  await wait(200)
  const f2 = path.join(outDir, 'drag-frame-02.png')
  if (await shotKeep(app.port, f2)) gifFrames.push(f2)

  const gifPath = path.join(outDir, 'home-customize-drag-reorder.gif')
  if (gifFrames.length >= 2) {
    const enc = spawnSync(
      ffmpeg,
      [
        '-y',
        '-v',
        'error',
        '-framerate',
        '2',
        '-i',
        path.join(outDir, 'drag-frame-%02d.png'),
        '-vf',
        'scale=720:-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=full[p];[s1][p]paletteuse=dither=bayer',
        '-loop',
        '0',
        gifPath
      ],
      { encoding: 'utf8', windowsHide: true }
    )
    let ok = enc.status === 0 && existsSync(gifPath) && statSync(gifPath).size > 1000
    if (!ok) {
      const enc2 = spawnSync(
        ffmpeg,
        ['-y', '-v', 'error', '-framerate', '2', '-i', path.join(outDir, 'drag-frame-%02d.png'), '-vf', 'scale=720:-1:flags=lanczos', '-plays', '0', gifPath],
        { encoding: 'utf8', windowsHide: true }
      )
      ok = enc2.status === 0 && existsSync(gifPath) && statSync(gifPath).size > 1000
      check('drag GIF encoded', ok, {
        err: ((enc2.stderr || '') + (enc.stderr || '')).slice(0, 400),
        gif: path.relative(repo, gifPath),
        frames: gifFrames.length,
        via: 'plays-fallback'
      })
    } else {
      check('drag GIF encoded', ok, { gif: path.relative(repo, gifPath), frames: gifFrames.length })
    }
  } else {
    check('drag GIF encoded', false, { frames: gifFrames.length })
  }

  // Keep a still of the post-drag customize panel (mirage).
  await app.ev(setTheme('mirage'))
  const afterStill = path.join(outDir, 'home-customize-mirage-after-drag-1440.png')
  check('shot after drag (mirage)', await shotKeep(app.port, afterStill), { file: path.relative(repo, afterStill) })
} catch (e) {
  pass = false
  console.log('FAIL', String(e?.stack ?? e))
  check('harness threw', false, { err: String(e?.message ?? e).slice(0, 400) })
} finally {
  await app.stop()
}

pass = pass && results.every((r) => r.pass)
console.log(JSON.stringify({ pass, results }, null, 2))
console.log('shots dir', outDir)
try {
  console.log('files', readdirSync(outDir))
} catch {
  /* ignore */
}
process.exit(pass ? 0 : 1)
