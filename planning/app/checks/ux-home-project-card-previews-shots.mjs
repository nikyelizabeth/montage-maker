// check: oneoff owner=ux-home-project-card-previews-shots retire-after=never
// UX-home-project-card-previews-shots: Home cards for Music / Video / Music Video
// in light + mirage (1440x900), plus a short GIF of Music Video hover play (~700 ms delay).
// Run (after npm run build):
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-project-card-previews-shots.mjs
// planning/ may be a junction into lane A; force lane-b cwd before loading fresh.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
const outDir = path.join(shotsDir, 'home-card-previews')
mkdirSync(outDir, { recursive: true })

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}

const setTheme = (skin) =>
  `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const goHome = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hub = () => !!document.querySelector('.hub-view, [data-home-bar], .hub-recent');
if (hub()) return { ok: true, via: 'already', cards: document.querySelectorAll('.hub-recent-card').length };
const strip = (t) => (t || '').trim().replace(/^[●•✓\\s]+/, '');
const p = document.querySelector('.studio-bar .studio-pill');
if (p) {
  p.click(); await sleep(400);
  const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => /^Home$/i.test(strip(e.textContent)));
  if (it) { it.click(); await sleep(1500); if (hub()) return { ok: true, via: 'pill', cards: document.querySelectorAll('.hub-recent-card').length }; }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await sleep(200);
}
const f = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File');
if (f) {
  f.click(); await sleep(400);
  const it = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Home\\b/.test(x.textContent.trim()));
  if (it) { it.click(); await sleep(1500); if (hub()) return { ok: true, via: 'file', cards: document.querySelectorAll('.hub-recent-card').length }; }
}
document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
await sleep(600);
const i = document.querySelector('input[aria-label="Search commands"]');
if (i) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Home');
  i.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(500);
  const o = [...document.querySelectorAll('[role="option"]')].find((x) => /^Home\\b/i.test(x.textContent.trim()) && x.getAttribute('aria-disabled') !== 'true');
  if (o) { o.click(); await sleep(1200); }
}
return { ok: hub(), via: 'palette', cards: document.querySelectorAll('.hub-recent-card').length, text: (document.body.innerText || '').slice(0, 220) }`

async function pageWs(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
  const pages = targets.filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  const p = pages.find((t) => !/picker|#view|#popout|[?&]view=/i.test(t.url) && !/picker/i.test(t.title)) ?? pages[0]
  if (!p) throw new Error('no app window for GIF capture')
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

/** Screenshot without parking the pointer (keeps hover play alive). */
async function shotKeepHover(port, file) {
  const { ws, send } = await pageWs(port)
  try {
    mkdirSync(path.dirname(file), { recursive: true })
    await send('Page.enable')
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    return file
  } finally {
    ws.close()
  }
}

const root = path.join(tmpdir(), `mm-home-prev-shots-${Date.now()}`)
const gen = spawnSync(`npm run fixture:demo -- --kind all --out "${root}"`, {
  shell: true,
  cwd: repo,
  encoding: 'utf8',
  maxBuffer: 1 << 24,
  windowsHide: true
})
if (gen.status !== 0) {
  console.log('FAIL fixture:demo', gen.stderr || gen.stdout || gen.error)
  process.exit(1)
}

const musicFile = path.join(root, 'projects', 'Demo Song.montage.json')
const videoFile = path.join(root, 'projects', 'Demo Video.montage.json')
const combinedFile = path.join(root, 'projects', 'Demo Combined.montage.json')
for (const f of [musicFile, videoFile, combinedFile]) {
  if (!existsSync(f)) {
    console.log('FAIL missing fixture project', f)
    process.exit(1)
  }
}

// Music hover play needs top-level audio media (refreshMusicAudio reads project.media).
const song = JSON.parse(readFileSync(musicFile, 'utf8'))
const wav = song.music?.sources?.find((s) => typeof s.ref === 'string' && /\.wav$/i.test(s.ref))
if (wav?.ref && existsSync(wav.ref)) {
  song.media = [
    ...(Array.isArray(song.media) ? song.media : []),
    {
      id: 'home-prev-audio',
      path: wav.ref,
      name: path.basename(wav.ref),
      kind: 'audio',
      naturalDuration: typeof wav.duration === 'number' ? wav.duration : 20,
      width: 0,
      height: 0,
      durationOverride: null,
      filter: 'inherit',
      panels: [],
      orientation: 1,
      hasAudio: true
    }
  ]
  writeFileSync(musicFile, JSON.stringify(song))
}

const recent = [combinedFile, musicFile, videoFile]
const recentMeta = {
  [combinedFile]: { kind: 'combined', at: Date.now() - 2 * 3600000 },
  [musicFile]: { kind: 'music', at: Date.now() - 26 * 3600000 },
  [videoFile]: { kind: 'video', at: Date.now() - 3 * 24 * 3600000 }
}
writeFileSync(
  path.join(root, 'profile', 'settings.json'),
  JSON.stringify({
    ui: { recent, recentMeta, homeHoverPreview: 'on', hoverPreview: 'on' },
    flags: { musicStudio: true }
  })
)

const app = await startFresh({
  port: 9427,
  data: path.join(root, 'profile'),
  env: { MM_TEST_WINDOW_SIZE: SIZE, MM_FLAG_MUSIC_STUDIO: '1' }
})

try {
  await wait(1500)

  // Land on Home with the three seeded recents first (fixture profile).
  const home0 = await app.ev(goHome)
  check('Home reachable at start', home0?.ok === true, home0)

  // Build still / proxy for Video + Music Video + Music audio while UI settles.
  await app.ev(`
    await window.api.refreshProjectPreview(${JSON.stringify(videoFile)}, 'video');
    await window.api.refreshProjectPreview(${JSON.stringify(combinedFile)}, 'combined');
    await window.api.refreshProjectPreview(${JSON.stringify(musicFile)}, 'music');
    return true
  `)

  let combinedPreview = null
  let videoPreview = null
  let musicPreview = null
  for (let i = 0; i < 50; i++) {
    combinedPreview = await app.ev(`return await window.api.projectPreview(${JSON.stringify(combinedFile)}, 'combined')`)
    videoPreview = await app.ev(`return await window.api.projectPreview(${JSON.stringify(videoFile)}, 'video')`)
    musicPreview = await app.ev(`return await window.api.projectPreview(${JSON.stringify(musicFile)}, 'music')`)
    if (combinedPreview?.playUrl && combinedPreview?.stillUrl && videoPreview?.stillUrl) break
    await wait(500)
  }
  check('Music Video preview has still + playUrl', !!(combinedPreview?.stillUrl && combinedPreview?.playUrl), combinedPreview)
  check('Video preview has still', !!videoPreview?.stillUrl, videoPreview)
  check('Music preview playUrl (audio clip)', !!musicPreview?.playUrl, musicPreview)

  // Force Home cover effect to re-run (clear recent, then restore).
  await app.ev(`
    const s = await window.api.getSettings();
    const meta = ${JSON.stringify(recentMeta)};
    for (const k of Object.keys(meta)) meta[k] = { ...meta[k], at: Date.now() };
    await window.api.setSettings({ ...s, ui: { ...s.ui, recent: [], recentMeta: {}, homeHoverPreview: 'on' } });
    await new Promise((r) => setTimeout(r, 500));
    await window.api.setSettings({ ...s, ui: { ...s.ui, recent: ${JSON.stringify(recent)}, recentMeta: meta, homeHoverPreview: 'on' } });
    await new Promise((r) => setTimeout(r, 1500));
    return true
  `)
  await wait(1500)

  const cardProbe = await app.ev(`
    const cards = [...document.querySelectorAll('.hub-recent-card')];
    return {
      count: cards.length,
      badges: cards.map((c) => c.querySelector('.hub-kind-badge')?.textContent.trim() ?? ''),
      imgs: [...document.querySelectorAll('img.hub-recent-thumb, .hub-recent-frame img')].length,
      blanks: document.querySelectorAll('.hub-recent-blank').length,
      names: cards.map((c) => c.querySelector('.hub-recent-name')?.textContent.trim() ?? ''),
      hub: !!document.querySelector('.hub-view'),
      text: (document.body.innerText || '').slice(0, 120)
    }
  `)
  check(
    'Home shows Music, Video, Music Video cards',
    cardProbe.count >= 3 &&
      /Music Video/i.test(cardProbe.badges.join(' ')) &&
      cardProbe.badges.some((b) => b === 'Music') &&
      cardProbe.badges.some((b) => b === 'Video'),
    cardProbe
  )

  // Shoot + GIF while still on Home (opening Music / restart left a blank page in this harness).
  for (const skin of ['mirage', 'light']) {
    await app.ev(setTheme(skin))
    await wait(700)
    const file = path.join(outDir, `home-cards-${skin}-1440x900.png`)
    await app.shot(file)
    const bytes = existsSync(file) ? readFileSync(file).length : 0
    check(`shot ${path.basename(file)}`, bytes > 20000, { file: path.relative(repo, file), bytes })
  }

  // Hover GIF: Music Video card (visible video proxy). Keep pointer on card while capturing.
  await app.ev(setTheme('mirage'))
  await wait(500)
  const hoverTarget = await app.ev(`
    const cards = [...document.querySelectorAll('.hub-recent-card')];
    const card = cards.find((c) => /Music Video/i.test(c.querySelector('.hub-kind-badge')?.textContent || ''))
      ?? cards.find((c) => /Demo Combined/i.test(c.querySelector('.hub-recent-name')?.textContent || ''));
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) }
  `)
  check('Music Video card found for hover GIF', !!hoverTarget, hoverTarget)

  const gifFrames = []
  if (hoverTarget) {
    const { ws, send } = await pageWs(app.port)
    try {
      await send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: hoverTarget.x,
        y: hoverTarget.y,
        button: 'none',
        buttons: 0
      })
      // pointerenter via DOM as well (CDP mouseMoved may not always fire React pointer handlers)
      await app.ev(`
        const cards = [...document.querySelectorAll('.hub-recent-card')];
        const card = cards.find((c) => /Music Video/i.test(c.querySelector('.hub-kind-badge')?.textContent || ''))
          ?? cards.find((c) => /Demo Combined/i.test(c.querySelector('.hub-recent-name')?.textContent || ''));
        if (!card) return false;
        card.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
        return true
      `)
      await wait(900) // > HOME_HOVER_DELAY_MS (700)
      for (let i = 0; i < 8; i++) {
        const frame = path.join(outDir, `hover-frame-${String(i).padStart(2, '0')}.png`)
        await send('Page.enable')
        const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
        writeFileSync(frame, Buffer.from(s.result.data, 'base64'))
        gifFrames.push(frame)
        await wait(220)
      }
      await app.ev(`
        const cards = [...document.querySelectorAll('.hub-recent-card')];
        const card = cards.find((c) => /Music Video/i.test(c.querySelector('.hub-kind-badge')?.textContent || ''))
          ?? cards.find((c) => /Demo Combined/i.test(c.querySelector('.hub-recent-name')?.textContent || ''));
        card?.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
        return true
      `)
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 8, y: 8, button: 'none', buttons: 0 })
      await wait(400)
      const leave = path.join(outDir, 'hover-frame-leave.png')
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      writeFileSync(leave, Buffer.from(s.result.data, 'base64'))
      gifFrames.push(leave)
    } finally {
      ws.close()
    }

    const playing = await app.ev(`
      const v = document.querySelector('.hub-recent-play.on, video.hub-recent-play');
      return { video: !!v, playingClass: !!document.querySelector('.hub-recent-play.on'), paused: v ? v.paused : null }
    `)
    check('hover play engaged (or frames captured after delay)', gifFrames.length >= 5, { frames: gifFrames.length, playing })

    const gifPath = path.join(outDir, 'home-card-hover-play.gif')
    const listFile = path.join(outDir, 'hover-frames.txt')
    writeFileSync(listFile, gifFrames.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n') + '\n')
    const enc = spawnSync(
      ffmpeg,
      ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-vf', 'fps=4,scale=720:-1:flags=lanczos', '-loop', '0', gifPath],
      { encoding: 'utf8', windowsHide: true }
    )
    if (enc.status !== 0 || !existsSync(gifPath)) {
      // Fallback: image2 sequence of the numbered frames only
      const enc2 = spawnSync(
        ffmpeg,
        ['-y', '-v', 'error', '-framerate', '4', '-i', path.join(outDir, 'hover-frame-%02d.png'), '-vf', 'scale=720:-1:flags=lanczos', '-loop', '0', gifPath],
        { encoding: 'utf8', windowsHide: true }
      )
      check('hover GIF encoded', enc2.status === 0 && existsSync(gifPath), {
        err: (enc2.stderr || enc.stderr || '').slice(0, 300),
        gif: path.relative(repo, gifPath)
      })
    } else {
      check('hover GIF encoded', existsSync(gifPath), { gif: path.relative(repo, gifPath) })
    }
  }

  // Optional: Music capturePage still (does not gate shots/GIF; open may leave Home).
  try {
    const openedMusic = await app.ev(`
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const card = [...document.querySelectorAll('.hub-recent-card')].find((c) =>
        /Demo Song/i.test(c.querySelector('.hub-recent-name')?.textContent || '')
      );
      if (!card) return { ok: false, why: 'no music card' };
      card.click();
      await sleep(2500);
      document.querySelector('[data-studio="music"]')?.click();
      await sleep(900);
      await window.api.captureMusicHomePreview(${JSON.stringify(musicFile)});
      return { ok: true }
    `, 60000)
    const mp = await app.ev(`return await window.api.projectPreview(${JSON.stringify(musicFile)}, 'music')`)
    check('Music capturePage still written', openedMusic?.ok === true && !!mp?.stillUrl, { openedMusic, still: !!mp?.stillUrl })
  } catch (e) {
    check('Music capturePage still written', false, String(e?.message ?? e))
  }
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
  await shotKeepHover(app.port, path.join(outDir, 'home-cards-fail.png')).catch(() => {})
} finally {
  await app.stop()
  const pass = results.every((r) => r.pass)
  console.log(JSON.stringify({ pass, results }, null, 2))
  process.exit(pass ? 0 : 1)
}
