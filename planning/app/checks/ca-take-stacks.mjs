// check: oneoff owner=CA-take-stacks-ui retire-after=never
// CA-take-stacks-ui: Take stacks section of the clip inspector at 1280x800 in the Video Studio.
//  - menu row present; three takes named interview_take1..3 in the library -> one suggested group; Stack adds 2 alternates.
//  - Swap changes the shown take; Split with no free lane says so and changes nothing; Confirm closes the stack and keeps all 3 library items.
//  - undo steps restore; shots: mirage, light, hc.
// Run (after npm run build): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ca-take-stacks.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
let app
const undo = () => app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return 1`)
const btn = (re) => app.ev(`${clickJs} const b = [...document.querySelectorAll('[data-testid=take-stack] button')].find((x) => ${re}.test(x.textContent.trim()) && !x.disabled); if (b) clk(b); await sleep(600); return !!b`)
const clip = () => app.ev(`const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0]; return { src: c.sourceId, alts: (c.alts ?? []).map((a) => a.sourceId), media: window.__mmPreview.project.media.length }`)
const panelText = () => app.ev(`return document.querySelector('[data-testid=take-stack]')?.textContent ?? null`)

try {
  const empty = path.join(tmpdir(), 'mm-h1-empty-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9394, env: { MM_TEST_WINDOW_SIZE: '1280x800' }, cwd: empty })
  const proj = await app.makeProject({ name: 'ca-take-stacks', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
  const pj = JSON.parse(readFileSync(proj, 'utf8'))
  const base = pj.media[0]
  base.name = 'interview_take1.mp4'
  pj.media.push({ ...base, id: 'tk2', name: 'interview_take2.mp4' }, { ...base, id: 'tk3', name: 'interview_take3.mp4' })
  writeFileSync(proj, JSON.stringify(pj))
  await app.open(proj)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => x.textContent.trim() === 'Video Studio'); if (b) clk(b); await sleep(1500); return !!b`)
  const menu = await app.ev(`return { row: !!document.querySelector('[role=menubar]') || [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'File') }`)
  log('menu row present', menu.row, menu)

  // Select the only clip (Ctrl+A in the timeline) and open the Take stacks group.
  await app.ev(`${clickJs} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) { clk(adv); await sleep(600) }
    const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels.find((x) => x.mirrorOf === null); const c = p.clips.find((x) => x.sourceId);
    window.__mmSel.set([sc.id + '/' + p.id + '/' + c.id]); await sleep(400);
    const tab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim())); if (tab) clk(tab); await sleep(300);
    const g = [...document.querySelectorAll('details')].find((d) => /^Take stacks$/i.test((d.querySelector('summary')?.textContent || '').trim())); if (g) { g.open = true; g.scrollIntoView({ block: 'center' }) } await sleep(400);
    return !!document.querySelector('[data-testid=take-stack]')`)
  console.log('INFO', JSON.stringify(await app.ev(`return { tl: !!document.querySelector('.tl-scroll'), sel: document.querySelectorAll('[aria-selected=true], .selected').length, groups: [...document.querySelectorAll('summary, h3, h4')].map((x) => x.textContent.trim().slice(0, 24)).slice(0, 30), insp: !!document.querySelector('.inspector, aside') }`)))
  const t0 = await panelText()
  log('Take stacks section shows one suggested group of 3', /interview.*3 takes/i.test(t0 ?? ''), t0)
  await app.shot(path.join(shotsDir, 'ca-takes-suggested.png'))

  await btn(/^Stack$/)
  const s1 = await clip()
  log('Stack adds two alternates; library keeps 3 items', s1.alts.length === 2 && s1.media === 3, s1)
  await app.shot(path.join(shotsDir, 'ca-takes-stacked.png'))

  await btn(/^Swap$/)
  const s2 = await clip()
  log('Swap shows another take', s2.src !== s1.src && s2.alts.length === 2, s2)

  await btn(/^Split$/)
  const t1 = await panelText()
  const s3 = await clip()
  log('Split without a free lane says so and changes nothing', /No free lane/i.test(t1 ?? '') && s3.alts.length === 2, { t1, s3 })
  const vis1 = await app.ev(`const q = (re) => [...document.querySelectorAll('[data-testid=take-stack] button, [data-testid=take-stack] p')].find((x) => re.test(x.textContent)); const inView = (el) => { if (!el) return false; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight }; return { confirm: inView(q(/^Confirm take$/)), originals: inView(q(/^Originals stay in the library/)), note: inView(document.querySelector('[data-testid=take-stack-note]')) }`)
  log('Confirm take, originals line and split-refuse note are in view at 1280x800', vis1.confirm && vis1.originals && vis1.note, vis1)
  await app.shot(path.join(shotsDir, 'ca-takes-split-refuse.png'))

  await btn(/^Confirm take$/)
  const s4 = await clip()
  const t2 = await panelText()
  log('Confirm closes the stack; originals stay in the library', s4.alts.length === 0 && s4.media === 3 && /stay in the library/i.test(t2 ?? ''), { s4, t2 })
  await undo()
  const s5 = await clip()
  log('one undo brings the stack back', s5.alts.length === 2, s5)

  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 500)); return 1`)
    const vis = await app.ev(`const d = document.querySelector('[data-testid=take-stack]'); const r = d?.getBoundingClientRect(); return { open: !!d, w: r ? Math.round(r.width) : 0 }`)
    log(`section readable in ${t.id}`, vis.open && vis.w > 100, vis)
    await app.shot(path.join(shotsDir, `ca-takes-${t.id}.png`))
  }

  // Empty and protected states: fresh projects (a unique name has no take group; a protected take is left out of suggestions).
  for (const sc of [
    { id: 'empty', mutate: (pj) => { pj.media.length = 1; pj.media[0].name = 'solo_shot.mp4' }, expect: /No take groups found/i },
    { id: 'protected', mutate: (pj) => { pj.media[2].path = 'mmlib:00000000-0000-4000-8000-000000000003.mp4' }, expect: /interview.*2 takes/i }
  ]) {
    await app.stop()
    app = await startFresh({ port: 9394, env: { MM_TEST_WINDOW_SIZE: '1280x800' }, cwd: empty })
    const p2 = await app.makeProject({ name: 'ca-take-stacks-' + sc.id, resolution: '1280x720', fps: 30, sceneLength: 3,
      panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
    const j2 = JSON.parse(readFileSync(p2, 'utf8'))
    const b2 = j2.media[0]
    b2.name = 'interview_take1.mp4'
    j2.media.push({ ...b2, id: 'tk2', name: 'interview_take2.mp4' }, { ...b2, id: 'tk3', name: 'interview_take3.mp4' })
    sc.mutate(j2)
    writeFileSync(p2, JSON.stringify(j2))
    await app.open(p2)
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => x.textContent.trim() === 'Video Studio'); if (b) clk(b); await sleep(1500); return !!b`)
    await app.ev(`${clickJs} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) { clk(adv); await sleep(600) }
      const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels.find((x) => x.mirrorOf === null); const c = p.clips.find((x) => x.sourceId);
      window.__mmSel.set([sc.id + '/' + p.id + '/' + c.id]); await sleep(400);
      const tab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim())); if (tab) clk(tab); await sleep(300);
      const g = [...document.querySelectorAll('details')].find((d) => /^Take stacks$/i.test((d.querySelector('summary')?.textContent || '').trim())); if (g) { g.open = true; g.scrollIntoView({ block: 'center' }) } await sleep(400); return 1`)
    const tx = await panelText()
    log(`${sc.id} state text`, sc.expect.test(tx ?? ''), tx)
    await app.shot(path.join(shotsDir, `ca-takes-${sc.id}.png`))
  }
} catch (e) {
  log('check ran', false, String(e?.message ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
