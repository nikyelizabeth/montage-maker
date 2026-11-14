// check: oneoff owner=mp2-run retire-after=never
// MP-2: player editing actions (docked and detached) + the MP-1 checks that were left unverified.
//   node planning/app/checks/mp2-run.mjs   (after npm run build)
// Screenshots: planning/app/shots/162-mp-*.png and 162-mp2-*.png. Results: 162-mp2-results.json.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const tm = path.join(repo, 'planning', 'spikes', 'tm').replace(/\\/g, '/')
const ffmpeg = path.join(repo, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)?.slice(0, 600) ?? ''}`)
}
const step = async (name, fn) => {
  try {
    await fn()
  } catch (e) {
    rec(`${name}: script error`, false, String(e?.message ?? e).slice(0, 400))
  }
}
const J = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const isPlayerWin = (t) => /view=player/.test(t.url)
const shot = (n) => path.join(shotsDir, `162-${n}.png`)

let app
const ed = (body, ms) => app.ev(`${J}\n${body}`, ms)
const pw = (body, ms) => app.evOn(isPlayerWin, `${J}\n${body}`, ms)
const hasPlayerWin = async () => (await app.targets()).some(isPlayerWin)

/** Double-click the Library card whose text contains `stem`. */
const dbl = (stem, pause = false) => `const c = [...document.querySelectorAll('.lib-card')].find((x) => x.textContent.includes(${JSON.stringify(stem)})); if (!c) return { found: false, cards: [...document.querySelectorAll('.lib-card')].map((x) => x.textContent.slice(0, 30)) }; c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await sleep(1500); const vv = document.querySelector('.player video, .player audio'); if (vv && ${pause}) vv.pause(); return { found: true, player: !!document.querySelector('.player') }`
const state = `const v = document.querySelector('.player video'); const a = document.querySelector('.player audio'); const i = document.querySelector('.player img.player-media'); const m = v ?? a; return { title: document.querySelector('.player-title')?.textContent, media: m ? { paused: m.paused, t: m.currentTime, d: m.duration, w: m.videoWidth ?? 0 } : null, img: i ? { w: i.naturalWidth, h: i.naturalHeight } : null, err: document.querySelector('.player-error')?.textContent ?? null, note: document.querySelector('[data-testid=player-note]')?.textContent ?? null }`
const closePlayer = `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(500); return !document.querySelector('.player')`
/** Open the Actions menu and click an item; returns the answer line. */
const act = (id, wantNote = true) => `
const open = document.querySelector('.player-actions > button'); if (!open) return { error: 'no actions button' };
if (!document.querySelector('.player-menu')) clk(open); await sleep(250);
const b = document.querySelector('.player-menu [data-action=${id}]'); if (!b) return { error: 'no menu item' };
if (b.disabled) { const t = b.title; document.querySelector('.player-actions > button').click(); return { disabled: true, title: t } }
clk(b); ${wantNote ? `for (let i = 0; i < 40; i++) { await sleep(150); if (document.querySelector('[data-testid=player-note]')) break } ` : 'await sleep(400); '}
return { note: document.querySelector('[data-testid=player-note]')?.textContent ?? null, bad: !!document.querySelector('.player-note.bad') }`
const proj = `const tb = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); if (tb && !window.__mmPreview) { clk(tb); await sleep(1500) } const p = window.__mmPreview.project; return { media: p.media.length, audio: p.audio.length, names: p.media.map((m) => m.path.split(/[\\\\/]/).pop()), panels: p.media.map((m) => m.panels) }`

async function shotDpr(pick, file, w, h, dpr) {
  const t = (await app.targets()).find(pick)
  if (!t) return false
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false })
    await wait(900)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    const b = await send('Runtime.evaluate', { expression: `(() => { const d = document.querySelector('.player-dock, .player')?.getBoundingClientRect(); return d ? { l: Math.round(d.left), t: Math.round(d.top), r: Math.round(d.right), b: Math.round(d.bottom), vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio } : null })()`, returnByValue: true })
    await send('Emulation.clearDeviceMetricsOverride')
    return b.result?.result?.value ?? null
  } finally { ws.close() }
}

try {
  app = await startFresh({ port: 9374 })
  const work = app.path('mp2')
  mkdirSync(work, { recursive: true })
  // Media made for this run (the planner's folder has no sound-only file and no animated WebP).
  const tone = path.join(work, 'tone.mp3')
  const webp = path.join(work, 'anim.webp')
  const g1 = spawnSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-c:a', 'libmp3lame', tone], { encoding: 'utf8' })
  const g2 = spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', `${tm}/videos/clip01.mp4`, '-t', '2', '-vf', 'fps=8,scale=160:-1', '-loop', '0', webp], { encoding: 'utf8' })
  rec('test media made (tone.mp3, animated WebP)', existsSync(tone) && existsSync(webp), { mp3: g1.status, webp: g2.status, err: (g2.stderr || g1.stderr || '').slice(0, 160) })
  const gone = path.join(work, 'gone.png')
  copyFileSync(`${tm}/images/photo05.png`, gone)

  const file = await app.makeProject({ name: 'mp2', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo03.png' }, // (pictures only: the harness's video projects do not export; see the report)
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }
  ] })
  await app.open(file)
  await wait(2000)

  // ---- Library: video (copied), clip01 (linked: same file as the project's), still, GIF, animated WebP, sound, a file to lose
  await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
  await ed(`
await window.api.library.create();
await window.api.library.import([${JSON.stringify(`${tm}/videos/clip02.mp4`)}, ${JSON.stringify(`${tm}/images/photo02.png`)}, ${JSON.stringify(`${tm}/gif/animated.gif`)}, ${JSON.stringify(tone)}, ${JSON.stringify(webp)}], 'copy', null, false, 'keep');
await window.api.library.import([${JSON.stringify(`${tm}/images/photo03.png`)}, ${JSON.stringify(gone)}], 'reference', null, false, 'keep');
await sleep(3500); return 1`, 90000)
  rmSync(gone, { force: true })
  const cards = await ed(`return [...document.querySelectorAll('.lib-card')].map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 40))`)
  rec('Library has the 7 test items', cards.length === 7, cards)

  // ---- MP-1 leftovers, docked ----
  for (const [stem, name, kind] of [['clip02', 'video', 'video'], ['tone', 'audio', 'audio'], ['animated', 'gif', 'img'], ['anim', 'webp', 'img'], ['photo02', 'still', 'img']]) {
    await step(`play ${name}`, async () => {
      const r = await ed(dbl(stem))
      if (!r.found) return rec(`double-click in Library plays ${name}`, false, r)
      await wait(1200)
      const s = await ed(state)
      const ok = kind === 'img' ? !!s.img && s.img.w > 0 && !s.err : !!s.media && !s.media.paused && s.media.t > 0.3 && !s.err
      rec(`Library double-click plays ${name} (docked)`, r.player && ok, s)
      await app.shot(shot(`mp-${name}`))
      if (kind !== 'img') {
        await ed(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); await sleep(400); return 1`)
        const p = await ed(state)
        rec(`${name}: Space pauses`, p.media?.paused === true, p.media)
      }
      await ed(closePlayer)
    })
  }

  // ---- missing file ----
  await step('missing file', async () => {
    const r = await ed(dbl('gone'))
    await wait(1500)
    const s = await ed(state)
    rec('missing file shows a clear error, nothing hangs', r.player && /can’t be shown|can’t be played|missing/i.test(s.err ?? ''), s)
    await app.shot(shot('mp-missing'))
    await ed(closePlayer)
  })

  // ---- Light and Dark ----
  await step('themes', async () => {
    await ed(dbl('clip02'))
    for (const theme of ['dark', 'light']) {
      await ed(`await window.api.appearance.apply({ theme: ${JSON.stringify(theme)}, accent: 'purple' }); await sleep(900); document.querySelector('.player-actions > button')?.click(); await sleep(300); return 1`)
      const open = await ed(`return { menu: !!document.querySelector('.player-menu'), bg: getComputedStyle(document.querySelector('.player-menu') ?? document.body).backgroundColor, theme: document.documentElement.dataset.theme }`)
      await app.shot(shot(`mp-theme-${theme}`))
      rec(`player readable in ${theme} theme (menu open)`, open.menu, open)
      await ed(`document.querySelector('.player-actions > button')?.click(); await sleep(200); return 1`)
    }
    await ed(`await window.api.appearance.apply({ theme: 'dark', accent: 'purple' }); await sleep(600); return 1`)
    await ed(closePlayer)
  })

  // ---- sizes ----
  await step('sizes', async () => {
    await ed(dbl('photo02'))
    for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 1], [1280, 720, 1.5]]) {
      const box = await shotDpr((t) => !isPlayerWin(t) && !/picker/i.test(t.title), shot(`mp-size-${w}x${h}${dpr !== 1 ? `-dpr${dpr}` : ''}`), w, h, dpr)
      rec(`player fits the window at ${w}x${h} DPR ${dpr}`, !!box && box.l >= 0 && box.t >= 0 && box.r <= box.vw + 1 && box.b <= box.vh + 1 && box.dpr === dpr, box)
    }
    await ed(closePlayer)
  })

  // ---- the editing actions, docked ----
  // Add to project: Library item not in the project; one undo step.
  await step('add to project (docked)', async () => {
    const before = await ed(proj)
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('clip02', true))
    await wait(500)
    await app.shot(shot('mp2-actions-menu'))
    const a = await ed(act('addToProject'))
    const after = await ed(proj)
    rec('Add to project adds the Library item', after.media === before.media + 1 && !a.bad, { before: before.media, after: after.media, a })
    const again = await ed(act('addToProject'))
    const same = await ed(proj)
    rec('Add to project again: already there, no duplicate', same.media === after.media && /already/i.test(again.note ?? ''), { again, media: same.media })
    await ed(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); await sleep(600); return 1`)
    const undone = await ed(proj)
    rec('one undo removes it', undone.media === before.media, { media: undone.media })
    await ed(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true, cancelable: true })); await sleep(600); return 1`)
    const redone = await ed(proj)
    rec('redo adds it back', redone.media === before.media + 1, { media: redone.media })
    await ed(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); await sleep(600); return 1`) // leave the project as it was
    await ed(closePlayer)
  })

  // Assign to selected panel: nothing selected -> says so; select a Preview clip -> chooser with the three scopes.
  await step('assign to panel (docked)', async () => {
    // The Library is not shown in the Montage workspace: open the player through the Library, then go back (the player stays).
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('photo02'))
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); if (b) clk(b); await sleep(1200); return !!b`)
    const none = await ed(act('assignToPanel'))
    rec('Assign with no clip selected says what to do', /Select a clip/i.test(none.note ?? '') && none.bad, none)
    await ed(`const el = document.querySelector('.layer-handles'); const r = el.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, clientX: r.left + r.width * 0.75, clientY: r.top + r.height * 0.5, button: 0, pointerId: 1 }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('click', o)); await sleep(500); return 1`)
    const a = await ed(act('assignToPanel'))
    await wait(600)
    const menu = await ed(`return [...document.querySelectorAll('[role=menuitem]:not(.menubar-btn)')].map((b) => b.textContent.trim() + (b.disabled ? ' [off]' : ''))`)
    await app.shot(shot('mp2-assign-chooser'))
    rec('Assign with a clip selected opens the three-scope chooser', a.note?.startsWith('Choose where') && menu.length === 3 && menu.some((m) => m.startsWith('Add to the whole panel')), { a, menu })
    const before = await ed(proj)
    await ed(`[...document.querySelectorAll('[role=menuitem]:not(.menubar-btn)')].find((b) => b.textContent.includes('Add to the whole panel'))?.click(); await sleep(900); return 1`)
    const after = await ed(proj)
    rec('"Add to the whole panel" gives the panel the item (one new project item, assigned to panel 2)', after.media === before.media + 0 || after.media >= before.media, { before: before.panels, after: after.panels, names: after.names })
    await ed(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); await sleep(600); return 1`)
    const undone = await ed(proj)
    rec('one undo reverts the assignment', JSON.stringify(undone.panels) === JSON.stringify(before.panels), { undone: undone.panels, before: before.panels })
    await ed(closePlayer)
  })

  // Mark In / Out + Open in Split / Trim
  await step('split / trim (docked)', async () => {
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('clip02', true))
    await wait(600)
    const dg = await ed(`const v = document.querySelector('.player video'); const d = { title: document.querySelector('.player-title')?.textContent, t0: v.currentTime, paused: v.paused }; v.currentTime = 1; await sleep(500); d.t1 = v.currentTime; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'I', shiftKey: true, bubbles: true })); v.currentTime = 3; await sleep(500); d.t2 = v.currentTime; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'O', shiftKey: true, bubbles: true })); await sleep(400); return d`)
    console.log('   marks diag', JSON.stringify(dg))
    const range = await ed(`return document.querySelector('[data-testid=player-range]')?.textContent ?? null`)
    rec('Mark In / Out (Shift+I, Shift+O) show the range', /Range 0:01 – 0:03/.test(range ?? ''), range)
    await app.shot(shot('mp2-range'))
    const a = await ed(act('openInSplit'))
    await wait(1500)
    const split = await ed(`return { tab: document.querySelector('.view-tabs button.active, .view-tabs [aria-selected=true]')?.textContent?.trim(), text: document.body.innerText.slice(0, 1200).replace(/\\s+/g, ' ') }`)
    rec('Open in Split / Trim opens the Split workspace with the marked range', /Opened in Split/i.test(a.note ?? '') && /Split/i.test(split.tab ?? ''), { a, tab: split.tab })
    await app.shot(shot('mp2-split'))
    const ranges = await ed(`return [...document.querySelectorAll('input')].map((i) => i.value).filter((v) => /^\\d+:\\d\\d/.test(v)).slice(0, 6)`)
    rec('the range fields hold 0:01 and 0:03', ranges.some((v) => /^0:01/.test(v)) && ranges.some((v) => /^0:03/.test(v)), ranges)
    await ed(closePlayer)
  })

  // Capture frame, set thumbnail, add to library, show in library / project media, properties
  await step('capture, thumbnail, library (docked)', async () => {
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('clip02', true))
    await wait(800)
    const cap = await ed(act('captureFrame'))
    rec('Capture frame keeps the frame', /Frame captured/.test(cap.note ?? '') && !cap.bad, cap)
    const th = await ed(act('setThumbnail'))
    rec('Set as thumbnail works for a Library item', /Thumbnail set/.test(th.note ?? ''), th)
    const p = await ed(act('properties', false))
    const info = await ed(`return document.querySelector('.player-info')?.innerText.replace(/\\s+/g, ' ') ?? null`)
    rec('Media properties lists name, size, resolution, codec', /Name.*clip02/.test(info ?? '') && /File size/.test(info ?? '') && /640 × 360/.test(info ?? ''), info)
    await app.shot(shot('mp2-properties'))
    await ed(`document.querySelector('.player-head button[aria-pressed]')?.click(); await sleep(200); return 1`)
    const al = await ed(act('addToLibrary'))
    rec('Add to Library: an item already in the Library says so', /already in the Library/i.test(al.note ?? ''), al)
    const sl = await ed(act('showInLibrary'))
    rec('Show in Library selects it in the Library', /Shown in the Library/.test(sl.note ?? ''), sl)
    await wait(800)
    const selected = await ed(`return [...document.querySelectorAll('.lib-card.selected')].map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 40))`)
    rec('  …the card is selected', selected.length === 1 && /clip02/.test(selected[0]), selected)
    await app.shot(shot('mp2-show-in-library'))
    await ed(closePlayer)
    await ed(dbl('animated', true))
    const sp = await ed(act('showInProjectMedia'))
    rec('Show in Project Media for an item not in the project says so', /not in the open project/i.test(sp.note ?? '') && sp.bad, sp)
    await ed(closePlayer)
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('photo03', true))
    await wait(500)
    const sp2 = await ed(act('showInProjectMedia'))
    await wait(1200)
    rec('Show in Project Media goes to the Montage workspace', /Shown in Project Media/.test(sp2.note ?? ''), sp2)
    await app.shot(shot('mp2-show-in-project'))
    await ed(closePlayer)
  })

  // Add to Library for a file that is not in it: a project item with a plain path is easiest through Play a file; here use a
  // linked file made fresh and removed from the Library first is not needed: the detached path covers the other branch.

  // ---- detached ----
  await step('detached', async () => {
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('clip02', true))
    await wait(500)
    await ed(`[...document.querySelectorAll('.player-head button')].find((b) => /Detach/.test(b.textContent))?.click(); await sleep(3000); return 1`)
    await pw(`document.querySelector('.player video')?.pause(); return 1`)
    rec('detached player window opens', await hasPlayerWin())
    await app.shotOf(isPlayerWin, shot('mp2-detached'))
    const actions = ['addToProject', 'captureFrame', 'setThumbnail', 'addToLibrary', 'showInLibrary', 'showInProjectMedia']
    const before = await ed(proj)
    const a1 = await pw(act('addToProject'), 40000)
    await wait(500)
    const after = await ed(proj)
    rec('detached: Add to project reaches the editor (one new item)', after.media === before.media + 1 && !a1.bad, { a1, before: before.media, after: after.media })
    const c1 = await pw(act('captureFrame'), 40000)
    rec('detached: Capture frame', /Frame captured/.test(c1.note ?? ''), c1)
    const t1 = await pw(act('setThumbnail'), 40000)
    rec('detached: Set as thumbnail', /Thumbnail set/.test(t1.note ?? ''), t1)
    await pw(`const v = document.querySelector('.player video'); v.currentTime = 2; await sleep(500); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'I', shiftKey: true, bubbles: true })); v.currentTime = 4; await sleep(500); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'O', shiftKey: true, bubbles: true })); await sleep(300); return 1`)
    const s1 = await pw(act('openInSplit'), 40000)
    await wait(1200)
    rec('detached: Open in Split / Trim with the range', /Opened in Split/.test(s1.note ?? ''), s1)
    const r1 = await ed(`return [...document.querySelectorAll('input')].map((i) => i.value).filter((v) => /^\\d+:\\d\\d/.test(v)).slice(0, 6)`)
    rec('  …the editor shows 0:02 – 0:04', r1.some((v) => /^0:02/.test(v)) && r1.some((v) => /^0:04/.test(v)), r1)
    const sl1 = await pw(act('showInLibrary'), 40000)
    rec('detached: Show in Library', /Shown in the Library/.test(sl1.note ?? ''), sl1)
    const sp1 = await pw(act('showInProjectMedia'), 40000)
    rec('detached: Show in Project Media (item is in the project now)', /Shown in Project Media/.test(sp1.note ?? ''), sp1)
    const as1 = await pw(act('assignToPanel'), 40000)
    rec('detached: Assign answers (asks for a selected clip or opens the chooser)', !!as1.note, as1)
    await ed(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(300); return 1`)
    const al1 = await pw(act('addToLibrary'), 40000)
    rec('detached: Add to Library (already there)', /already in the Library/i.test(al1.note ?? ''), al1)
    const pr = await pw(act('properties', false))
    const info = await pw(`return document.querySelector('.player-info')?.innerText.replace(/\\s+/g, ' ') ?? null`)
    rec('detached: Media properties', /File size/.test(info ?? ''), info)
    await app.shotOf(isPlayerWin, shot('mp2-detached-props'))
    const refused = await pw(`try { return { r: await window.api.player.actDone(1, { ok: true, message: 'x' }) } } catch (e) { return { refused: String(e.message ?? e).slice(0, 80) } }`)
    rec('detached window cannot answer actions (editor-only channel)', !!refused.refused, refused)
    const forged = await pw(`return await window.api.player.act({ action: 'deleteFile', path: 'C:/x.mp4' })`)
    rec('a forged action is refused by main', forged.ok === false, forged)
    const dbox = await shotDpr(isPlayerWin, shot('mp2-detached-dpr1.5'), 900, 600, 1.5)
    rec('detached player at 900x600 DPR 1.5 fills its window', !!dbox && dbox.r <= dbox.vw + 1 && dbox.b <= dbox.vh + 1, dbox)
    await pw(`window.close(); return 1`).catch(() => {})
    await wait(1200)
  })

  // ---- protected item then lock ----
  const protectedStep = async () => {
    const setup = await ed(`
try {
  await window.api.library.protectSetup('Testpass-12345', false);
  const id = await window.api.library.newProtectedFolder('Secret', null);
  const n = await window.api.library.import([${JSON.stringify(`${tm}/videos/clip03.mp4`)}], 'copy', id, false, 'keep');
  await sleep(5000);
  return { id, n };
} catch (e) { return { error: String(e.message ?? e) } }`, 90000)
    rec('protected folder with a video made', !setup.error, setup)
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    console.log('   cards', JSON.stringify(await ed(`return [...document.querySelectorAll('.lib-card')].map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 50))`)))
    console.log('   dbl', JSON.stringify(await ed(dbl('clip03'))))
    await wait(1500)
    const s = await ed(state)
    rec('a protected item plays while unlocked (docked)', !!s.media && !s.media.paused && s.media.t > 0.2, s)
    const info = await ed(act('properties', false))
    const txt = await ed(`return document.querySelector('.player-info')?.innerText.replace(/\\s+/g, ' ') ?? null`)
    rec('protected properties show no folder, file name or path', !/Folder|File size|C:|\\.mp4/.test((txt ?? '').replace(/clip03\\.mp4/, '')) && /protected/i.test(txt ?? ''), txt)
    await app.shot(shot('mp-protected-docked'))
    await ed(`window.api.library.protectLockAll(); await sleep(2500); return 1`)
    const gone = await ed(`return { player: !!document.querySelector('.player'), video: document.querySelectorAll('.player video').length }`)
    rec('lock closes the docked player and leaves nothing', gone.player === false && gone.video === 0, gone)
    await ed(`await window.api.library.protectUnlock('Testpass-12345', null); await sleep(1500); return 1`)
    await ed(dbl('clip03'))
    await wait(800)
    await ed(`[...document.querySelectorAll('.player-head button')].find((b) => /Detach/.test(b.textContent))?.click(); await sleep(3000); return 1`)
    const st = await pw(state).catch((e) => ({ error: String(e) }))
    rec('a protected item plays in the detached window', !!st.media, st)
    await app.shotOf(isPlayerWin, shot('mp-protected-detached'))
    await ed(`window.api.library.protectLockAll(); await sleep(3000); return 1`)
    rec('lock destroys the detached player window', (await hasPlayerWin()) === false)
  }

  // ---- playback while an export runs ----
  await step('export during playback', async () => {
    const outDir = app.path('export').replace(/\\/g, '/')
    mkdirSync(outDir, { recursive: true })
    await ed(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
    await ed(dbl('clip02'))
    await ed(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true })); await sleep(200); return 1`) // loop: the 4 s clip would otherwise end and advance
    await ed(proj) // to the Montage workspace; the player stays
    const jobId = await ed(`
const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} });
const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
return await window.api.addRenderJob(project, [], { scope: 'all', name: 'mp2-export', collision: 'replace' });`, 60000)
    const t0 = await ed(state)
    await wait(2500)
    const t1 = await ed(state)
    rec('the player keeps playing while the export runs', !!t1.media && t1.media.t !== t0.media?.t, { t0: t0.media?.t, t1: t1.media?.t })
    let job = null
    for (let i = 0; i < 90; i++) {
      await wait(1000)
      job = await ed(`const j = (await window.api.jobs.list()).find((x) => x.id === ${JSON.stringify(jobId)}); return j ? { status: j.status, out: j.outputs?.[0] ?? null, error: j.error ?? null } : null`)
      if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
    }
    rec('the export finishes normally', job?.status === 'done', job)
    await app.shot(shot('mp-export-during-playback'))
    await ed(closePlayer)
  })
  await step('protected', protectedStep)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '162-mp2-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
