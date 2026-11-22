// check: oneoff owner=4925b-captions retire-after=never
// 4925b: Library > More > "Add captions to the montage" on a transcribed item, then Text panel "Export .srt…"; the saved file is read back.
// Hooks (unpackaged + isolated data only): MM_TEST_TRANSCRIPT=1 (stub speech engine), MM_TEST_SUBTITLE_PATH (answers the save dialog).
//   node planning/app/checks/captions-4925b.mjs   (after npm run build)
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
let app
try {
  const env = { MM_TEST_TRANSCRIPT: '1' }
  // An empty working folder makes the app use the npm ffmpeg-static (the self-built vendor ffmpeg fails the Tier-1 analysis pass on this clip: exit -22).
  const empty = path.join(tmpdir(), 'mm-h1-empty-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9391, env, cwd: empty })
  const srt = app.path('captions-out.srt')
  env.MM_TEST_SUBTITLE_PATH = srt
  await app.restart() // relaunch so the hook path is in the environment
  await wait(1000)
  // the open project needs the clip itself, so the export in cp3 has video under the caption
  const proj = await app.makeProject({ name: 'captions-4925b', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
  await app.open(proj)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
  const lib = await app.makeLibrary(['videos/clip01.mp4'])
  log('library built', lib.total >= 1, lib)
  // wait for the analysis (stub transcript) to land
  // (the snapshot does not carry the analysis: ask main for the transcript SRT, which reads the stored analysis)
  let has = false
  let last = null
  const ids = await app.ev(`const s = await window.api.library.snapshot(); return (s.assets ?? []).map((a) => a.id)`)
  await app.ev(`await window.api.library.analyseNow(${JSON.stringify(ids)}); return 1`).catch(() => {})
  for (let i = 0; i < 60 && !has; i++) {
    await wait(1000)
    last = await app.ev(`return await window.api.text.captionsFromAsset(${JSON.stringify(ids[0])})`).catch((e) => String(e))
    has = !!last?.srt
  }
  log('stub transcript stored on the item', has, { last, status: await app.ev(`return await window.api.library.indexStatus()`).catch((e) => String(e)), asset: await app.ev(`const s = await window.api.library.snapshot(); const a = s.assets[0]; return { sources: await window.api.text.captionSources([a.id]), analysed: a.analysed, prep: a.prep, hasAudio: a.hasAudio, src: a.src, path: a.path }`).catch((e) => String(e)) })
  const goTo = (name) => app.ev(`${clickJs}
const label = (x) => x.textContent.replace('●', '').replace('▾', '').trim();
let b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => label(x) === ${JSON.stringify(name)});
let via = 'tabs';
if (!b) { const pill = document.querySelector('.studio-pill'); if (pill) { clk(pill); await sleep(600); b = [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"]')].find((x) => label(x) === ${JSON.stringify(name)}); via = 'pill' } }
const items = [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"]')].map(label).slice(0, 30);
if (b) clk(b); await sleep(1500); return { via, found: !!b, items, tabs:[...document.querySelectorAll('nav.home-tabs button')].map(label) }`)
  const nav = await goTo('Library')
  log('Library page opened', nav.found, nav)
  const sel =await app.ev(`${clickJs} for (let i = 0; i < 20 && !document.querySelector('.lib-card .thumb'); i++) await sleep(500); const c = document.querySelector('.lib-card .thumb'); if (c) clk(c); await sleep(800); return { card: !!c, bar: !!document.querySelector('[data-testid=lib-actionbar]'), tabs: [...document.querySelectorAll('.view-tabs button')].map((x) => x.textContent.trim()) }`)
  log('item selected', sel.card && sel.bar, sel)
  const more = await app.ev(`${clickJs} const b = [...document.querySelectorAll('[data-testid=lib-actionbar] button')].find((x) => /More/.test(x.textContent)); if (b) clk(b); await sleep(500); return !!b`)
  log('More menu opened', more === true)
  const added = await app.ev(`${clickJs} const it = [...document.querySelectorAll('[role=menuitem], .menu button, .menu-item')].find((x) => /Add captions to the montage/.test(x.textContent)); if (it) clk(it); await sleep(2000); const notice = (document.body.innerText.match(/Captions added[^\\n]*|This item has no[^\\n]*|There is no[^\\n]*|[^\\n]*not available[^\\n]*/) ?? [])[0]; const t = window.__mmPreview?.project?.arrangement?.texts ?? []; return { found: !!it, notice, hasPreview: !!window.__mmPreview, texts: t.map((x) => ({ name: x.name, kind: x.kind, blocks: x.blocks?.length, captions: !!x.captions })) }`)
  log('Add captions reported success', added.found && /Captions added/.test(added.notice ?? ''), added)
  await app.shot(path.join(shotsDir, '4925-library-captions-added.png'))
  const vid = await goTo('Video Studio')
  const texts = await app.ev(`const t = window.__mmPreview?.project?.arrangement?.texts ?? []; return t.map((x) => ({ name: x.name, kind: x.kind, blocks: x.blocks?.length, captions: !!x.captions }))`)
  log('caption script is in the project', texts.some((t) => t.captions && t.blocks === 2), { vid, texts })
  // Text panel
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('button, [role=tab]')].find((x) => /^Text\\b/.test(x.textContent.trim())); if (b) clk(b); await sleep(900); return !!b`)
  const exp = await app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => /Export \\.srt/.test(x.textContent)); if (b) clk(b); await sleep(1200); return !!b`)
  log('Export .srt button found and pressed', exp === true)
  await app.shot(path.join(shotsDir, '4925-text-panel-export-srt.png'))
  const got = existsSync(srt) ? readFileSync(srt, 'utf8') : ''
  log('.srt content matches the cues', /Hello from the test/.test(got) && /Second caption line/.test(got) && /00:00:00,000 --> 00:00:01,500/.test(got), got)
  // cp3: preview frame vs the same frame of a real export, with the caption burned in (first cue spans 0-1.5 s)
  const cmp = await app.compare({ t: 0.5, tag: '4925-caption' })
  log('preview vs export with caption (mean abs diff <= 6)', cmp.meanAbsDiff <= 6, cmp)
  const capCmp = await app.compare({ t: 0.5, tag: '4925-caption-lower', region: { x: 0, y: 0.6, w: 1, h: 0.4 }, exportFile: cmp.exportFile })
  log('caption region (lower 40%) diff', capCmp.meanAbsDiff <= 10, capCmp)
} catch (e) {
  log('check ran', false, String(e?.message ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
