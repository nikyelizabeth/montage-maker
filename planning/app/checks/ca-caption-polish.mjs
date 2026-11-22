// check: oneoff owner=CA-caption-polish-proof retire-after=never
// CA-caption-polish-proof: (1) a caption imported from VTT and styled with the preset caption-social through the Text panel is exported for real at
// 1920x1080, 1080x1920 and 1080x1080: caption pixels appear only in the cue's frames and inside the frame / title-safe area;
// (2) shots of the preset "Apply" menu and the VTT import dialog. Isolated data only (startFresh).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ca-caption-polish.mjs
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 700))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const raw = (png) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 29 })
  if (r.status !== 0) throw new Error('ffmpeg could not read ' + png)
  return r.stdout
}
const VTT1 = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nCaption proof\n'
let app
const media = { rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png', mediaInfo: { width: 640, height: 480, naturalDuration: null, kind: 'image' } }
const goVideo = () => app.ev(`${clickJs}
const label = (x) => x.textContent.replace('●', '').replace('▾', '').trim();
let b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => label(x) === 'Video Studio');
if (!b) { const pill = document.querySelector('.studio-pill'); if (pill) { clk(pill); await sleep(600); b = [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"]')].find((x) => label(x) === 'Video Studio') } }
if (b) clk(b); await sleep(1500);
const adv = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); if (adv) { clk(adv); await sleep(1200) }
return { found: !!b, adv: !!adv, tabs: [...document.querySelectorAll('.view-tabs button')].map((x) => x.textContent.trim()) }`)
const openTextPanel = () => app.ev(`${clickJs} const b = [...document.querySelectorAll('button, [role=tab]')].find((x) => /^[▸▾]?\\s*Titles & text/.test(x.textContent.trim())); if (b && b.getAttribute('aria-expanded') !== 'true') clk(b); await sleep(900); return { found: !!b, expanded: b?.getAttribute('aria-expanded') }`)
const openImport = () => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => /Import subtitles/.test(x.textContent)); if (b) clk(b); await sleep(800); return !!b`)
const fillVtt = (vtt) => app.ev(`${clickJs} const t = document.querySelector('textarea.script-source'); if (!t) return { ok: false }; const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, ${JSON.stringify(vtt)}); t.dispatchEvent(new Event('input', { bubbles: true })); await sleep(900); return { ok: true, dialogText: document.querySelector('[role=dialog]')?.innerText?.slice(0, 500) }`)
const confirmImport = () => app.ev(`${clickJs} const b = [...document.querySelectorAll('[role=dialog] button')].find((x) => /^Import subtitles$/.test(x.textContent.trim())); if (b) clk(b); await sleep(1200); return !!b`)
const applyPreset = (id) => app.ev(`${clickJs} const li = document.querySelector('ul.layer-list li'); if (li) clk(li); await sleep(700); const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => /Choose a preset/.test(o.textContent))); if (!s) return { diag: true, li: !!li, selects: [...document.querySelectorAll('select')].map((x) => [...x.options].slice(0, 2).map((o) => o.textContent).join('|')), h4: [...document.querySelectorAll('h4, summary')].map((x) => x.textContent.trim()).slice(0, 30), sel: document.querySelector('ul.layer-list li[aria-selected=true]')?.textContent?.slice(0, 40) }; const opt = [...s.options].find((o) => o.value === ${JSON.stringify(id)}); if (!opt) return { missing: true }; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, opt.value); s.dispatchEvent(new Event('change', { bubbles: true })); s.scrollIntoView({ block: 'center' }); await sleep(900); return { groups: [...s.querySelectorAll('optgroup')].map((g) => g.label), options: [...s.options].map((o) => o.textContent), style: window.__mmPreview.project.arrangement.texts[0].style }`)
const texts = () => app.ev(`return (window.__mmPreview?.project?.arrangement?.texts ?? []).map((t) => t.blocks.map((b) => b.text))`)

try {
  const empty = path.join(tmpdir(), 'mm-ca-empty-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9392, env: {}, cwd: empty })
  for (const [res, W, H] of [['1920x1080', 1920, 1080], ['1080x1920', 1080, 1920], ['1080x1080', 1080, 1080]]) {
    await wait(3000) // let the previous app instance release the debugging port
    const file = await app.makeProject({ name: `ca-${res}`, resolution: res, fps: 30, sceneLength: 3, panels: [media] })
    await app.open(file)
    await wait(1500)
    const nav = await goVideo()
    const tp = await openTextPanel()
    const io = await openImport()
    const fv = await fillVtt(VTT1)
    const ci = await confirmImport()
    const added = await texts()
    if (!added.length) {
      const dump = await app.ev(`return [...document.querySelectorAll('button, [role=tab]')].map((x) => x.textContent.trim().slice(0, 24)).filter(Boolean).slice(0, 70)`)
      await app.shot(path.join(shotsDir, 'ca-caption-debug.png'))
      log(`${res}: import steps`, false, { nav, tp, io, fv, ci, dump })
    }
    const ap = await applyPreset('caption-social')
    log(`${res}: caption imported and preset applied`, added.length === 1 && ap?.style?.uppercase === true, { added, style: ap?.style })
    const exp = await app.exportClip(`ca-${res}`)
    const frames = [0.5, 1.5, 2.5].map((t, i) => app.frameFromFile(exp, t, path.join(shotsDir, `ca-caption-${res}-${i}.png`)))
    const [before, during, after] = frames.map(raw)
    const bbox = (a, b) => {
      let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 3
        if (Math.abs(a[o] - b[o]) > 40 || Math.abs(a[o + 1] - b[o + 1]) > 40 || Math.abs(a[o + 2] - b[o + 2]) > 40) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      }
      return { n, x0, y0, x1, y1 }
    }
    const inCue = bbox(before, during)
    const outCue = bbox(before, after)
    log(`${res}: caption pixels appear in the cue frame (1.5 s)`, inCue.n > 200, inCue)
    log(`${res}: no caption pixels outside the cue (0.5 s and 2.5 s frames match)`, outCue.n < 50, outCue)
    log(`${res}: caption pixels stay inside the title-safe area (5% margin)`, inCue.n > 0 && inCue.x0 >= 0.05 * W && inCue.x1 <= 0.95 * W && inCue.y0 >= 0.05 * H && inCue.y1 <= 0.95 * H, inCue)
  }
  // UI shots on a fresh project: VTT import dialog, then preset menu.
  await wait(3000)
  const file = await app.makeProject({ name: 'ca-ui', resolution: '1920x1080', fps: 30, sceneLength: 6, panels: [media] })
  await app.open(file)
  await wait(1500)
  await goVideo()
  await openTextPanel()
  log('Import subtitles dialog opened', (await openImport()) === true)
  const vtt = 'WEBVTT\n\nNOTE a comment\n\n00:00:01.000 --> 00:00:02.500\n<v Ann>Hello <b>there</b>\n\n00:00:03.000 --> 00:00:04.000\nSecond\nline\n'
  const filled = await fillVtt(vtt)
  log('VTT text shows the parsed cues in the dialog', filled.ok && /Hello there/.test(filled.dialogText ?? '') && /Second/.test(filled.dialogText ?? ''), filled)
  await app.shot(path.join(shotsDir, 'ca-caption-vtt-import.png'))
  await confirmImport()
  const n = await texts()
  log('VTT import added the two cues as text blocks', JSON.stringify(n) === JSON.stringify([['Hello there', 'Second\nline']]), n)
  const applied = await applyPreset('caption-social')
  log('preset menu has a Built-in group and Apply changes the style', !!applied && applied.groups?.includes('Built-in') && applied.options.length > 5, applied)
  await app.shot(path.join(shotsDir, 'ca-caption-presets.png'))
} catch (e) {
  log('check ran', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
