// check: oneoff owner=ui0-run retire-after=never
// UI-0 audit (1.6.2): screenshots of the current UI + DOM harvest of Properties controls.
// Run (after npm run build): node planning/app/checks/ui0-run.mjs [1280|1920]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const W = Number(process.argv[2] ?? 1920)
const H = W === 1280 ? 720 : 1080
const tag = `162-ui0-${W}`
const out = (n) => path.join(shotsDir, `${tag}-${n}.png`)
const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`

let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 200)) } }
const size = async () => { await app.ev(`if (document.body.innerText.includes('Exit fullscreen')) await window.api.window.toggleFullscreen(); return 1`).catch(() => {}); await wait(1200); await app.ev(`window.resizeTo(${W}, ${H}); return 1`); await wait(900) }
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button, button')].find((x) => x.closest('.view-tabs') && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)
const mode = (m) => app.ev(`${clickJs} const b = document.querySelector('[data-mode="${m}"]'); if (b) clk(b); await new Promise((r) => setTimeout(r, 1000)); return !!b`)

try {
  app = await startFresh({ port: W === 1280 ? 9376 : 9375 })
  await size()
  // --- Empty states (fresh instance, empty project, no Library yet)
  await step('empty-montage', async () => { note('empty-quick-view', await app.ev('return document.body.innerText.slice(0,300)')); await app.shot(out('empty-montage-quick')) })
  await step('empty-adv', async () => { await mode('advanced'); await app.shot(out('empty-montage-advanced')) })
  await step('empty-library', async () => { await view('Library'); await app.shot(out('empty-library')) })
  await step('empty-jobs', async () => { await view('Jobs'); await app.shot(out('empty-jobs')) })

  // --- Test Library with nested folders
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

  // --- 60-item project
  const panels = []
  const cols = 10, rows = 6
  for (let i = 0; i < 60; i++) {
    const c = i % cols, r = Math.floor(i / cols)
    const media = i % 6 === 5 ? `videos/clip${String((i % 12) + 1).padStart(2, '0')}.mp4` : `images/photo${String((i % 10) + 1).padStart(2, '0')}.png`
    const p = { rect: { x: c / cols, y: r / rows, w: 1 / cols, h: 1 / rows }, media }
    if (media.endsWith('.mp4')) p.mediaInfo = { kind: 'video', width: 640, height: 360, naturalDuration: 5 }
    panels.push(p)
  }
  const file = await app.makeProject({ name: 'ui0-sixty', sceneLength: 2, panels })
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
  await step('card-metrics', async () => {
    note('cards', await app.ev(`
const c = document.querySelector('.region.left [class*="card"], .region.left .media-card, .region.left li');
const sel = [...document.querySelectorAll('.region.left select')].length;
const cards = document.querySelectorAll('.region.left .media-card, .region.left [class*="media-item"], .region.left [class*="thumb-card"]').length;
const first = c ? { cls: c.className, w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height), text: c.innerText.slice(0, 120) } : null;
return { selectsInLeft: sel, cards, first, buttons: [...document.querySelectorAll('.region.left button')].slice(0, 40).map((b) => (b.getAttribute('aria-label') || b.textContent || b.title).trim().slice(0, 30)) }`))
  })
  // Properties: expand every section, shoot full length, harvest controls
  await step('props', async () => {
    const info = await app.ev(`
${clickJs}
for (const t of [...document.querySelectorAll('.region.right .section-toggle[aria-expanded="false"]')]) clk(t);
await new Promise((r) => setTimeout(r, 900));
const body = document.querySelector('.region.right .region-body');
return { scrollHeight: body?.scrollHeight, clientHeight: body?.clientHeight, sections: [...document.querySelectorAll('.region.right section.section')].map((s) => ({ id: s.dataset.section, h: Math.round(s.getBoundingClientRect().height) })) }`)
    note('props-size', info)
    const n = Math.min(12, Math.ceil(info.scrollHeight / Math.max(info.clientHeight - 40, 200)))
    for (let i = 0; i < n; i++) {
      await app.ev(`const b = document.querySelector('.region.right .region-body'); b.scrollTop = ${i} * (b.clientHeight - 40); await new Promise((r) => setTimeout(r, 400)); return 1`)
      await app.shot(out(`props-scroll${String(i + 1).padStart(2, '0')}`))
    }
    const harvest = await app.ev(`
const lab = (el) => { const l = el.closest('label'); const t = el.getAttribute('aria-label') || el.title || (l && l.innerText.trim()) || el.textContent.trim() || el.placeholder || ''; return t.replace(/\\s+/g, ' ').slice(0, 100) };
const out = [];
for (const s of document.querySelectorAll('.region.right section.section')) {
  for (const el of s.querySelectorAll('input, select, textarea, button')) {
    if (el.classList.contains('section-toggle')) continue;
    out.push({ section: s.dataset.section, tag: el.tagName.toLowerCase(), type: el.type || '', label: lab(el), title: (el.title || '').slice(0, 140), value: el.type === 'checkbox' ? el.checked : (el.value ?? '').toString().slice(0, 30) });
  }
}
return out;`, 60000)
    writeFileSync(path.join(shotsDir, `${tag}-props-harvest.json`), JSON.stringify(harvest, null, 1))
    note('props-harvest-count', harvest.length)
  })
  await step('menus', async () => {
    const names = await app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
    note('menus', names)
    for (let i = 0; i < names.length; i++) {
      const items = await app.ev(`${clickJs}
const bs = document.querySelectorAll('.menubar-btn'); clk(bs[${i}]); await new Promise((r) => setTimeout(r, 600));
return [...document.querySelectorAll('[role="menu"] [role^="menuitem"], [role="menu"] button')].map((b) => ({ t: b.textContent.trim().slice(0, 60), dis: b.disabled || b.getAttribute('aria-disabled') === 'true' }))`)
      note('menu ' + names[i], items.length + ' items')
      writeFileSync(path.join(shotsDir, `${tag}-menu-${names[i].replace(/\W/g, '')}.json`), JSON.stringify(items, null, 1))
      await app.shot(out(`menu-${names[i].replace(/\W/g, '')}`))
      await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
    }
  })
  await step('tooltip', async () => {
    // Native title tooltips are not captured by CDP; record the long titles of toolbar/header buttons instead.
    note('titles', await app.ev(`return [...document.querySelectorAll('header button[title], .toolbar button[title]')].slice(0, 20).map((b) => b.title.slice(0, 90))`))
  })
  await step('timeline', async () => { await app.shot(out('advanced-timeline')) })
  await step('detach-props', async () => {
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => /^Show Properties in its own window/.test(x.getAttribute('aria-label') || '')); if (b) clk(b); await new Promise((r) => setTimeout(r, 2500)); return !!b`)
    const t = (await app.targets()).map((x) => x.url.slice(-60))
    note('targets', t)
    await app.shot(out('advanced-props-detached-main'))
    const pick = (x) => /popout|view=/i.test(x.url)
    await app.shotOf(pick, out('props-detached'))
    const info = await app.evOn(pick, `const b = document.scrollingElement; return { sh: document.body.scrollHeight, ih: innerHeight, sections: [...document.querySelectorAll('section.section')].map((s) => s.dataset.section) }`)
    note('detached', info)
    const n = Math.min(10, Math.ceil(info.sh / Math.max(info.ih - 60, 200)))
    for (let i = 1; i < n; i++) {
      await app.evOn(pick, `const el = [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible') || document.scrollingElement; el.scrollTop = ${i} * (el.clientHeight - 40); await new Promise((r) => setTimeout(r, 300)); return 1`)
      await app.shotOf(pick, out(`props-detached-scroll${String(i + 1).padStart(2, '0')}`))
    }
  })
} finally {
  writeFileSync(path.join(shotsDir, `${tag}-log.json`), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
