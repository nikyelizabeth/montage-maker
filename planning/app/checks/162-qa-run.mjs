// check: oneoff owner=162-qa-run retire-after=1.6.2
// QA-1.6.2: re-shoot the UI-0 audit views with the current build, same names, tag 162-qa-<W>.
// Run (after npm run build): node planning/app/checks/162-qa-run.mjs [1280|1920]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const W = Number(process.argv[2] ?? 1920)
const H = W === 1280 ? 720 : 1080
const tag = `162-qa-${W}`
const out = (n) => path.join(shotsDir, `${tag}-${n}.png`)
const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`

let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 200)) } }
const size = async () => { await app.ev(`if (document.body.innerText.includes('Exit fullscreen')) await window.api.window.toggleFullscreen(); return 1`).catch(() => {}); await wait(1200); await app.ev(`window.resizeTo(${W}, ${H}); return 1`); await wait(900) }
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)
const mode = (m) => app.ev(`${clickJs} const b = document.querySelector('[data-mode="${m}"]'); if (b) clk(b); await new Promise((r) => setTimeout(r, 1000)); return !!b`)

try {
  app = await startFresh({ port: W === 1280 ? 9386 : 9385 })
  await size()
  await step('empty-montage', async () => { note('empty-quick-view', await app.ev('return document.body.innerText.slice(0,400)')); await app.shot(out('empty-montage-quick')) })
  await step('empty-adv', async () => { await mode('advanced'); await app.shot(out('empty-montage-advanced')) })
  await step('empty-library', async () => { await view('Library'); await app.shot(out('empty-library')) })
  await step('empty-jobs', async () => { await view('Jobs'); await app.shot(out('empty-jobs')) })
  await step('library', async () => {
    const r = await app.ev(`
await window.api.library.create();
const f = async (name, parent) => { const r = await window.api.library.op({ op: 'createFolder', name, parent }); return r.created };
const a = await f('Holidays', null), b = await f('Beach', a), c = await f('Day 1', b), d = await f('Family', null), e = await f('Clips 2025', d);
const tm = ${JSON.stringify(path.join(process.cwd(), 'planning', 'spikes', 'tm').replace(/\\/g, '/'))};
const img = (i) => tm + '/images/photo' + String(i).padStart(2, '0') + '.png', vid = (i) => tm + '/videos/clip' + String(i).padStart(2, '0') + '.mp4';
await window.api.library.import([img(1), img(2), img(3), vid(1)], 'copy', c, false, 'keep');
await window.api.library.import([img(4), img(5), vid(2)], 'copy', b, false, 'keep');
await window.api.library.import([img(6), img(7), vid(3), vid(4)], 'copy', e, false, 'keep');
await window.api.library.import([img(8), img(9), img(10), vid(5)], 'reference', null, false, 'keep');
await new Promise((r) => setTimeout(r, 2500));
const s = await window.api.library.snapshot();
return { folders: [a,b,c,d,e], assets: (s.assets ?? []).length };`, 90000)
    note('library', r)
  })
  await step('lib-shot', async () => { await view('Library'); await wait(1500); await app.shot(out('library')) })

  const panels = []
  const cols = 10, rows = 6
  for (let i = 0; i < 60; i++) {
    const c = i % cols, r = Math.floor(i / cols)
    const media = i % 6 === 5 ? `videos/clip${String((i % 12) + 1).padStart(2, '0')}.mp4` : `images/photo${String((i % 10) + 1).padStart(2, '0')}.png`
    const p = { rect: { x: c / cols, y: r / rows, w: 1 / cols, h: 1 / rows }, media }
    if (media.endsWith('.mp4')) p.mediaInfo = { kind: 'video', width: 640, height: 360, naturalDuration: 5 }
    panels.push(p)
  }
  const file = await app.makeProject({ name: 'qa-sixty', sceneLength: 2, panels })
  await app.open(file)
  await size()
  await wait(1500)
  await step('quick-steps', async () => {
    await mode('quick')
    const names = await app.ev(`return [...document.querySelectorAll('nav.steps button')].map((b) => b.textContent.trim())`)
    note('quick-steps', names)
    for (let i = 0; i < names.length; i++) {
      await app.ev(`${clickJs} const b = document.querySelectorAll('nav.steps button')[${i}]; if (b) clk(b); await new Promise((r) => setTimeout(r, 1200)); return 1`)
      await app.shot(out(`quick-step${i + 1}`))
    }
  })
  await step('adv', async () => {
    await mode('advanced'); await wait(1000)
    await app.shot(out('advanced-media'))
    note('adv-regions', await app.ev(`return [...document.querySelectorAll('.region')].map((r) => ({ c: r.className, w: Math.round(r.getBoundingClientRect().width), h: Math.round(r.getBoundingClientRect().height) }))`))
  })
  await step('quick-roundtrip', async () => {
    const hash = () => app.ev(`const p = await window.api.project?.current?.(); return JSON.stringify(p ?? null).length`).catch(() => -1)
    const before = await hash()
    await mode('quick'); await mode('advanced'); await mode('quick'); await mode('advanced')
    note('roundtrip-size-before-after', [before, await hash()])
  })
  await step('props', async () => {
    const info = await app.ev(`
${clickJs}
for (const t of [...document.querySelectorAll('.region.right .section-toggle[aria-expanded="false"]')]) clk(t);
await new Promise((r) => setTimeout(r, 900));
const body = document.querySelector('.region.right .region-body');
return { scrollHeight: body?.scrollHeight, clientHeight: body?.clientHeight, sections: [...document.querySelectorAll('.region.right section.section')].map((s) => ({ id: s.dataset.section, h: Math.round(s.getBoundingClientRect().height) })) }`)
    note('props-size', info)
    const n = Math.min(6, Math.ceil((info.scrollHeight ?? 1) / Math.max((info.clientHeight ?? 400) - 40, 200)))
    for (let i = 0; i < n; i++) {
      await app.ev(`const b = document.querySelector('.region.right .region-body'); if (b) b.scrollTop = ${i} * (b.clientHeight - 40); await new Promise((r) => setTimeout(r, 400)); return 1`)
      await app.shot(out(`props-scroll${String(i + 1).padStart(2, '0')}`))
    }
  })
  await step('menus', async () => {
    const names = await app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
    note('menus', names)
    for (let i = 0; i < names.length; i++) {
      const items = await app.ev(`${clickJs}
const bs = document.querySelectorAll('.menubar-btn'); clk(bs[${i}]); await new Promise((r) => setTimeout(r, 600));
return [...document.querySelectorAll('[role="menu"] [role^="menuitem"], [role="menu"] button')].map((b) => b.textContent.trim().slice(0, 60))`)
      note('menu ' + names[i], items.length + ' items')
      writeFileSync(path.join(shotsDir, `${tag}-menu-${names[i].replace(/\W/g, '')}.json`), JSON.stringify(items, null, 1))
      if (['File', 'Media'].includes(names[i])) await app.shot(out(`menu-${names[i].replace(/\W/g, '')}`))
      await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
    }
  })
  await step('timeline', async () => { await app.shot(out('advanced-timeline')) })
  await step('detach-props', async () => {
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => /^Show .*in its own window/.test(x.getAttribute('aria-label') || '')); if (b) clk(b); await new Promise((r) => setTimeout(r, 2500)); return !!b`)
    note('targets', (await app.targets()).map((x) => x.url.slice(-60)))
    await app.shot(out('advanced-props-detached-main'))
    const pick = (x) => /popout|view=/i.test(x.url)
    await app.shotOf(pick, out('props-detached'))
  })
} finally {
  writeFileSync(path.join(shotsDir, `${tag}-log.json`), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
