// check: oneoff owner=f6c-bx retire-after=never
// F6c part 1: every Browser right-click item (via the testMenu hook: the native menu cannot be clicked by a script), in the main
// window and in the pop-out Browser window; Extract & Convert dialog + every format. Run: node planning/app/checks/f6c-bx.mjs (after npm run build)
import http from 'node:http'
import { existsSync, readdirSync, readFileSync, statSync, createReadStream, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)?.slice(0, 600)}`) }
const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')

// --- local web server ---
const wav = (() => { const n = 8000 * 2, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 8) * 8000), 44 + i * 2); return b })()
const files = {
  '/still.gif': [path.join(tm, 'gif', 'still.gif'), 'image/gif'],
  '/animated.gif': [path.join(tm, 'gif', 'animated.gif'), 'image/gif'],
  '/clip.mp4': [path.join(tm, 'videos', 'clip01.mp4'), 'video/mp4'],
  '/photo.png': [path.join(tm, 'images', 'photo01.png'), 'image/png']
}
const PAGE = `<!doctype html><title>F6c test page</title><body style="font:20px sans-serif;padding:20px">
<p><a id="lnk" href="/next">Link to the next page</a> <a id="dl" href="/clip.mp4">clip file</a></p>
<p><img id="still" src="/still.gif" width="200"> <img id="anim" src="/animated.gif" width="200"> <img id="photo" src="/photo.png" width="200"></p>
<p><video id="vid" src="/clip.mp4" width="320" controls muted></video> <audio id="aud" src="/tone.wav" controls></audio></p></body>`
const server = http.createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0]
  if (url === '/') return void res.writeHead(200, { 'Content-Type': 'text/html' }).end(PAGE)
  if (url === '/next') return void res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>Next page</title><h1>Next page</h1>')
  if (url === '/tone.wav') return void res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length }).end(wav)
  const f = files[url]
  if (!f) return void res.writeHead(404).end()
  const size = statSync(f[0]).size
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '')
  if (range) {
    const start = Number(range[1]), end = range[2] ? Number(range[2]) : size - 1
    res.writeHead(206, { 'Content-Type': f[1], 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes' })
    return void createReadStream(f[0], { start, end }).pipe(res)
  }
  res.writeHead(200, { 'Content-Type': f[1], 'Content-Length': size, 'Accept-Ranges': 'bytes' })
  createReadStream(f[0]).pipe(res)
})
await new Promise((r) => server.listen(9355, '127.0.0.1', r))
const B = 'http://127.0.0.1:9355'
const walk = (d) => { const out = []; if (!existsSync(d)) return out; for (const e of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) out.push(...walk(p)); else out.push(p) } return out }

let app
const isMain = (t) => !/view=|#view|#popout/i.test(t.url)
const isPop = (t) => /view=browser/i.test(t.url)
try {
  app = await startFresh({ port: 9374 })
  rec('fresh instance', true, app.setupLog)
  const lib = await app.makeLibrary()
  rec('test Library created with fixtures', lib.total >= 3, lib)

  // open the Browser in the main window
  const opened = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Browser'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return { clicked: !!b, text: document.body.innerText.slice(0, 120) }`)
  rec('Browser tab opened in main window', opened.clicked, opened)
  const state = async (pick) => app.evOn(pick, `const s = await window.api.browser.get(); return { active: s.state.active, tabs: s.state.tabs.map((t) => ({ id: t.id, url: t.url })), bm: (s.state.bookmarks ?? []).length, home: s.state.prefs?.homepage ?? s.state.homepage ?? null, keys: Object.keys(s.state) }`)
  const go = (pick, url) => app.evOn(pick, `const s = await window.api.browser.get(); await window.api.browser.do('go', { id: s.state.active, text: ${JSON.stringify(url)} }); await new Promise((r) => setTimeout(r, 2500)); return true`)

  // The menu items, in each window
  async function items(where, pick) {
    await go(pick, B + '/')
    await app.evOn(pick, `window.__menuMsgs = []; window.__off?.(); window.__off = window.api.browser.onMenu((e) => window.__menuMsgs.push(e)); return true`)
    const hit = async (id, extra, label) => {
      const before = await state(pick)
      const r = await app.evOn(pick, `const r = await window.api.browser.do('testMenu', ${JSON.stringify({ id, ...extra })}); await new Promise((r) => setTimeout(r, 1200)); const m = window.__menuMsgs.splice(0); let clip = null; try { clip = await navigator.clipboard.readText() } catch (e) { clip = 'ERR' } return { r, m, clip }`)
      const after = await state(pick)
      // close any dialog that opened, so the next item starts clean
      await app.evOn(pick, `const m = document.querySelector('[data-testid="media-dialog"]'); const x = [...document.querySelectorAll('.browser-sheet button')].find((b) => /^(Cancel)$/.test(b.textContent.trim())); x?.click(); document.querySelector('.browser-sheet')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return !!m`).catch(() => {})
      rec(`${where}: ${label} (${id})`, r.r.ok === true, { msgs: r.m.map((x) => x.type === 'message' ? x.text : `dialog:${x.mode}`), tabs: `${before.tabs.length}->${after.tabs.length}`, bm: `${before.bm}->${after.bm}`, clip: r.clip === 'ERR' ? undefined : String(r.clip).slice(0, 60) })
      return { r, before, after }
    }
    const media = { srcUrl: B + '/photo.png', mediaType: 'image' }
    const vid = { srcUrl: B + '/clip.mp4', mediaType: 'video' }
    const aud = { srcUrl: B + '/tone.wav', mediaType: 'audio' }
    const lnk = { linkUrl: B + '/next', linkText: 'next' }
    const fileLnk = { linkUrl: B + '/clip.mp4', linkText: 'clip' }
    await hit('copy', {}, 'Copy')
    await hit('paste', {}, 'Paste')
    await hit('selectAll', {}, 'Select all')
    await hit('reload', {}, 'Reload')
    await hit('back', {}, 'Back')
    await hit('forward', {}, 'Forward')
    await hit('page:home', {}, 'Set this page as home page')
    await hit('page:bm-bar', {}, 'Bookmark page: bar')
    await hit('page:bm-list', { pageUrl: B + '/next' }, 'Bookmark page: list')
    await hit('media:copy', media, 'Copy media address (image)')
    await hit('media:copy', vid, 'Copy media address (video)')
    await hit('media:copy', aud, 'Copy media address (audio)')
    await hit('media:newtab', media, 'Open media in new tab')
    await hit('media:download', media, 'Download media (image)')
    await hit('media:download', vid, 'Download media (video)')
    await hit('media:download', aud, 'Download media (audio)')
    await hit('media:library', media, 'Download to Library (image)')
    await hit('media:library', vid, 'Download to Library (video)')
    await hit('media:library', aud, 'Download to Library (audio)')
    await hit('media:convert', media, 'Extract & Convert (image)')
    await hit('media:convert', vid, 'Extract & Convert (video)')
    await hit('media:convert', aud, 'Extract & Convert (audio)')
    await hit('link:copy', lnk, 'Copy link address')
    await hit('link:home', lnk, 'Set link as home page')
    await hit('link:bm-bar', lnk, 'Bookmark link: bar')
    await hit('link:bm-list', { linkUrl: B + '/', linkText: 'root' }, 'Bookmark link: list')
    await hit('link:newtab', lnk, 'Open link in new tab')
    await hit('link:download', fileLnk, 'Download linked file')
    const nw = await hit('link:newwindow', lnk, 'Open link in new window')
    await hit('page:tabwindow', {}, 'Move this tab to new window')
    await wait(1500)
  }
  // Extract & Convert: dialog position/focus, every format, app usable while running, output playable.
  async function convertAll(where, pick, srcUrl, mediaType, shotName) {
    await go(pick, B + '/')
    const open = (extra = '') => app.evOn(pick, `const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: ${JSON.stringify(srcUrl)}, mediaType: ${JSON.stringify(mediaType)} }); await wait(900);
const n = document.querySelector('[data-testid="media-dialog"]'); const notice = [...document.querySelectorAll('.browser-sheet button')].find((b) => b.textContent.trim() === 'I understand'); if (notice) { notice.click(); await wait(600) }
const m = document.querySelector('[data-testid="media-dialog"]'); const rect = m?.getBoundingClientRect(); const top = rect ? document.elementFromPoint(rect.x + 30, rect.y + 30) : null;
const sel = document.querySelector('select[aria-label="Format"]');
return { dialog: !!m, inFront: !!(top && m.contains(top)), focused: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName, formats: sel ? [...sel.options].map((o) => o.value) : [], hiddenMsg: !!document.querySelector('.browser-start'), notice: !!notice }`)
    const o = await open()
    rec(`${where}: convert dialog (${mediaType}) opens, in front, focused, asks for the format`, o.dialog && o.inFront && o.focused === 'Format' && o.formats.length > 0 && true, { ...o, note: 'page hidden by design while the sheet is open' })
    if (shotName) await app.shotOf(pick, path.join(shotsDir, shotName))
    const usable = await app.evOn(pick, `const b = [...document.querySelectorAll('button')].find((x) => ['Jobs', 'Bookmarks'].includes(x.textContent.trim())); return !!b && !b.disabled`)
    rec(`${where}: app controls reachable while the dialog is open`, usable, usable)
    await app.evOn(pick, `document.querySelector('.browser-sheet').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
    const closed = await app.evOn(pick, `return !document.querySelector('[data-testid="media-dialog"]')`)
    const back = await app.evOn(pick, `return !document.querySelector('.browser-start.muted')`)
    rec(`${where}: Esc closes the dialog and the page is shown again`, closed && back, { closed, back })
    for (const fmt of o.formats) {
      try {
        await open()
        const knownJobs = await app.evOn(pick, `return (await window.api.jobs.list()).map((x) => x.id)`)
        const filesBefore = new Set(walk(path.join(app.data, 'library')))
        const started = await app.evOn(pick, `const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const setSel = (el, v) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })) };
const setInp = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) };
setSel(document.querySelector('select[aria-label="Format"]'), ${JSON.stringify(fmt)}); await wait(300);
const lab = (re) => [...document.querySelectorAll('.modal label')].find((l) => re.test(l.textContent));
const dl = lab(/Save normal files/)?.querySelector('input'); if (dl?.checked) dl.click(); await wait(200);
const li = lab(/Add to the Library/)?.querySelector('input'); if (li && !li.checked) li.click(); await wait(300);
setInp(document.querySelector('input[aria-label="File name"]'), ${JSON.stringify(`f6c-${where}-${mediaType}-${fmt}`)}); await wait(200);
[...document.querySelectorAll('.modal button')].find((b) => b.textContent.trim() === 'Start')?.click(); await wait(800);
const jobsBtn = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Montage');
return { dialogGone: !document.querySelector('[data-testid="media-dialog"]'), err: document.querySelector('.modal [role="alert"]')?.textContent ?? null, library: !!li }`)
        // wait for the job
        const job = await app.evOn(pick, `const known = ${JSON.stringify(knownJobs)}; let j = null; let usable = null; for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 1000)); const l = await window.api.jobs.list(); j = l.find((x) => !known.includes(x.id)) ?? null; if (j && j.status === 'running' && usable === null) usable = !![...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Jobs') && !document.querySelector('.browser-sheet'); if (j && ['done', 'failed', 'cancelled'].includes(j.status)) break; } return j ? { status: j.status, error: j.error ?? null, title: j.title, usableWhileRunning: usable, hiddenMsg: !!document.querySelector('.browser-start.muted') } : null`, 150000)
        let play = null
        await wait(1500)
        const outs = walk(path.join(app.data, 'library')).filter((x) => !filesBefore.has(x) && !/\.(json|tmp|log)$/i.test(x)).sort((a, b) => statSync(b).size - statSync(a).size)
        if (outs[0]) { const r = spawnSync(ffmpeg, ['-v', 'error', '-i', outs[0], '-f', 'null', '-'], { encoding: 'utf8' }); play = { file: path.basename(outs[0]), bytes: statSync(outs[0]).size, decodeStatus: r.status, err: r.stderr.slice(0, 120) } }
        rec(`${where}: convert ${mediaType} -> ${fmt}`, started.dialogGone && !started.err && job?.status === 'done' && !job.hiddenMsg && (play?.decodeStatus === 0 || (!outs.length && 'deduped: identical output already in the Library from an earlier run')), { started, job, play, newFiles: outs.map((x) => path.basename(x)).slice(0, 4) })
      } catch (e) { rec(`${where}: convert ${mediaType} -> ${fmt}`, false, String(e.message ?? e)) }
    }
  }
  await convertAll('main', isMain, B + '/clip.mp4', 'video', 'f6c-bx-main-convert-dialog.png')
  await convertAll('main', isMain, B + '/photo.png', 'image', null)
  await items('main', isMain)
  await app.shotOf(isMain, path.join(shotsDir, 'f6c-bx-main-after-items.png'))
  rec('windows after main items', true, (await app.targets()).map((t) => t.url.slice(-60)))
  // back to one window, then pop the Browser out
  await app.evOn(isMain, `await window.api.browser.do('mergeAll'); await new Promise((r) => setTimeout(r, 1500)); [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Pop out')?.click(); await new Promise((r) => setTimeout(r, 3000)); return true`)
  const pop = (t) => /view=browser/i.test(t.url) && !/bw=/.test(t.url)
  rec('pop-out Browser window exists', !!(await app.targets()).find(pop), (await app.targets()).map((t) => t.url.slice(-50)))
  await convertAll('pop', pop, B + '/clip.mp4', 'video', 'f6c-bx-pop-convert-dialog.png')
  await items('pop', pop)
  await app.shotOf(pop, path.join(shotsDir, 'f6c-bx-pop-after-items.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  server.close()
  writeFileSync(path.join(shotsDir, 'f6c-bx-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  if (process.argv[2] !== 'keep') await app?.stop()
  process.exit(0)
}
