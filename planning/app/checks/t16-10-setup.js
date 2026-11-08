// B10 setup: open the B6 test project (several scenes) through Project → recent file; Advanced mode;
// add two shapes in Overlays (playhead at 0) and put the second one on a clip of scene 2.
// Helpers on window.__t16 (overlay band geometry added).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-6.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const btnStarts = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btnStarts('Project')?.click()
await wait(400)
let item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === FILE)
if (!item) {
  const sub = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => /recent/i.test(b.textContent))
  sub?.click()
  sub?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await wait(400)
  item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === FILE)
}
if (!item) return { pass: false, why: 'recent item not found' }
item.click()
await wait(800)
const dont = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === "Don't save" || b.textContent.trim() === 'Don’t save')
if (dont) {
  dont.click()
  await wait(800)
}
const discard = [...document.querySelectorAll('button')].find((b) => /^Discard and open/.test(b.textContent.trim()))
if (discard) discard.click()
await wait(2000)
const adv = [...document.querySelectorAll('.mode-switch button')].find((b) => /advanced/i.test(b.textContent))
if (adv && !(adv.getAttribute('aria-pressed') === 'true' || adv.classList.contains('active'))) adv.click()
await wait(800)
const eng = () => window.__mmPreview
const proj = () => eng().project
eng().seek?.(0)
await wait(300)
const sec = document.querySelector('[data-section="layers"]')
if (!sec) return { pass: false, why: 'no Overlays section' }
if (sec.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await wait(400)
const choose = (sel, value) => {
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
  set.call(sel, value)
  sel.dispatchEvent(new Event('change', { bubbles: true }))
}
const shapes = sec.querySelector('select[aria-label="Add a shape"]')
const firstShape = [...shapes.options].find((o) => o.value)?.value
choose(shapes, firstShape)
await wait(400)
choose(sec.querySelector('select[aria-label="Add a shape"]'), firstShape)
await wait(400)
// Second layer: on the first clip of scene 2 (select the clip via its place so "Selected clip" is offered? the
// inspector offers the layer's own clip only, so set the scope by choosing a panel, then check the panel case too).
const layers = () => proj().arrangement.layers ?? []
const H = {
  wait,
  eng,
  proj,
  layers: () => layers().map((l) => ({ id: l.id, name: l.name, target: l.target, scene: l.scene, panel: l.panel, clip: l.clip, start: +l.start.toFixed(4), duration: +l.duration.toFixed(4) })),
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(400) },
  tl: (dur = Math.max(proj().arrangement.duration, 1)) => {
    const s = document.querySelector('.tl-scroll')
    const r = s.getBoundingClientRect()
    return { s, r, dur, x: (t) => r.left + 46 + (t / dur) * (s.clientWidth - 46 - 24) }
  },
  react: (type, x, y, extra = {}) => {
    const s = document.querySelector('.tl-scroll')
    const props = s[Object.keys(s).find((k) => k.startsWith('__reactProps'))]
    props[`on${type}`]({ clientX: x, clientY: y, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, buttons: type === 'PointerUp' ? 0 : 1, pointerId: 1, button: 0, preventDefault() {}, stopPropagation() {}, ...extra })
  },
  choose
}
window.__t16 = H
// Put the second (top) layer in scene 2, panel 1.
const insp = sec.querySelector('.layer-inspector select')
const s2 = proj().arrangement.scenes.filter((s) => !s.card)[1]
if (insp && s2) {
  choose(insp, `${s2.id}|0`)
  await wait(400)
}
const p = proj()
return {
  pass: layers().length === 2 && layers()[1].target === 'panel' && !!document.querySelector('.tl-scroll'),
  layers: H.layers(),
  scenes: p.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, duration: s.duration, card: !!s.card })),
  duration: p.arrangement.duration
}
