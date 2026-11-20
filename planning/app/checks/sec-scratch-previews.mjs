// check: oneoff owner=sec-scratch-intermediates retire-after=never
// SEC-scratch-intermediates cp1. Run with:
//   $env:MM_TEST_WINDOW_MODE='desktop'; powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-scratch-previews.mjs
// Real app, a protected Library folder with a video. The video and audio previews (proxies) are made while a poller looks for any
// non-MMENC2 file under the work folder's staging; the preview then plays through the media protocol with a known duration and seeks.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { MAGIC2 } = await import('../../../src/main/chunked.ts')

const tm = path.resolve('planning/spikes/tm')
const fix = mkdtempSync(path.join(tmpdir(), 'mm-scratchprev-'))
copyFileSync(path.join(tm, 'videos/clip01.mp4'), path.join(fix, 'clip01.mp4'))

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const dataDir = mkdtempSync(path.join(tmpdir(), 'mm-scratchprev-data-'))
const app = await startFresh({ port: 9398, data: dataDir, env: { MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
// The DevTools target list has a 2 s timeout in the shared lib, which a busy main process (encryption set-up, an encode) can miss:
// only that lookup is retried (read-only calls here), never a call that may already have run.
const readOnly = async (body, ms) => {
  for (let i = 0; ; i++) {
    try { return await app.ev(body, ms) } catch (e) { if (i >= 40 || !/TimeoutError|aborted due to timeout/.test(String(e))) throw e; await wait(500) }
  }
}

// Every file anywhere under the isolated work folder (staging, cache, scratch) other than MMENC2 files and the folder markers.
const workRoots = () => readdirSync(tmpdir()).filter((n) => n === 'montage-maker-work-dev').map((n) => path.join(tmpdir(), n))
const walk = (dir, hits = []) => {
  let entries = []
  try { entries = readdirSync(dir) } catch { return hits }
  for (const n of entries) {
    const p = path.join(dir, n)
    let st; try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) walk(p, hits)
    else hits.push({ p, size: st.size })
  }
  return hits
}
const plainIn = (list) => list.filter((f) => {
  if (f.size === 0 || /\.montage-maker-output$/.test(f.p)) return false
  let head; try { head = readFileSync(f.p).subarray(0, MAGIC2.length) } catch { return false }
  return !head.equals(MAGIC2) && /[\\/](staging|scratch|proxies|cache)[\\/]/i.test(f.p) && /\.(mp4|m4a|webm|mkv|part)$/i.test(f.p)
})
const seenPlain = new Set()
const poller = setInterval(() => { for (const r of workRoots()) plainIn(walk(r)).forEach((x) => seenPlain.add(x.p)) }, 20)

const waitProxy = async (item) => {
  // Ask for it (made in the background), then look until it is ready.
  await readOnly(`await window.api.preview.proxies([${JSON.stringify(item)}], 'interactive'); return true`, 30000)
  for (let i = 0; i < 480; i++) {
    const p = await readOnly(`return await window.api.preview.peekProxy(${JSON.stringify(item)})`, 20000)
    if (p) return p
    await wait(250)
  }
  return null
}
const play = (kind, file) => readOnly(`
  const url = 'media://local/' + encodeURIComponent(${JSON.stringify(file)});
  return await new Promise((resolve) => {
    const el = document.createElement(${JSON.stringify(kind === 'audio' ? 'audio' : 'video')});
    const t = setTimeout(() => resolve({ ok: false, why: 'timeout' }), 20000);
    el.onerror = () => { clearTimeout(t); resolve({ ok: false, why: 'error', code: el.error && el.error.code }) };
    el.muted = true;
    el.onloadeddata = () => {
      const d = el.duration;
      el.onseeked = () => { clearTimeout(t); resolve({ ok: Number.isFinite(d) && d > 0, d, seekedTo: el.currentTime }) };
      el.currentTime = Math.min(d / 2, 1);
    };
    el.src = url;
  })`, 40000)

try {
  await app.makeLibrary([])
  // Copy the video into the protected folder, so the item's path is protected (mmlib:).
  const made = await app.ev(`
    await window.api.library.protectSetup('Testpass-12345', false);
    const id = await window.api.library.newProtectedFolder('Sealed previews', null);
    await window.api.library.import([${JSON.stringify(path.join(fix, 'clip01.mp4'))}], 'copy', id, false, 'skip');
    for (let i = 0; i < 120; i++) {
      const s = await window.api.library.snapshot();
      const v = s.assets.find((a) => a.kind === 'video' && a.folderId === id);
      if (v) return { id, src: v.src, folderId: v.folderId };
      await new Promise((r) => setTimeout(r, 500));
    }
    return { id, src: null }`, 120000)
  console.log('imported', JSON.stringify(made))
  check('the video is in the protected folder', !!made.src && made.folderId === made.id, made)
  const vFile = made.src
  const vp = await waitProxy({ path: vFile, kind: 'video' })
  check('video preview made', !!vp, vp)
  if (vp) check('video preview plays, has a duration and seeks', (await play('video', vp)).ok, await play('video', vp))
  // The audio preview (m4a) is covered by test/sealedOutput.test.ts; the fixture clip's sound is not guaranteed.
  await wait(500)
  check('no plain preview file was ever seen under staging, scratch or the caches', seenPlain.size === 0, [...seenPlain].slice(0, 5))
  // Checkpoint 3: play the protected ORIGINAL through the media protocol too (the responses are no-store), then look for its bytes.
  const orig = await play('video', vFile)
  check('the protected original plays through the media protocol', orig.ok, orig)
  await app.shot(path.join(shotsDir, 'sec-scratch-previews.png')).catch(() => {})
} catch (error) {
  console.error(error)
  check('check ran to completion', false, String(error?.stack ?? error))
} finally {
  clearInterval(poller)
  await app.stop({ keep: true })
  await wait(1500) // Chromium flushes its caches on exit
  try {
    // Marker bytes: distinctive slices of the plain clip. None may appear in any file of the app data folder (Chromium cache, code cache,
    // GPU cache, session storage) or in the work folder (staging, scratch, proxies).
    const plain = readFileSync(path.join(fix, 'clip01.mp4'))
    const markers = [0.3, 0.5, 0.7].map((f) => plain.subarray(Math.floor(plain.length * f), Math.floor(plain.length * f) + 2048))
    const found = []
    const scan = (dir) => {
      let entries = []
      try { entries = readdirSync(dir) } catch { return }
      for (const n of entries) {
        const p = path.join(dir, n)
        let st; try { st = statSync(p) } catch { continue }
        if (st.isDirectory()) { scan(p); continue }
        if (st.size < 2048 || st.size > 512 * 1024 * 1024) continue
        let buf; try { buf = readFileSync(p) } catch { continue }
        if (markers.some((m) => buf.includes(m))) found.push(p)
      }
    }
    scan(dataDir)
    for (const r of workRoots()) scan(r)
    check('no plaintext marker bytes of the protected clip in app data (Chromium caches) or the work folder', found.length === 0, found.slice(0, 5))
  } finally {
    try { rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { /* best effort */ }
  }
}
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
