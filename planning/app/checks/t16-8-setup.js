// B8 setup: open the B6 test project (t16-6.montage.json: several scenes, a background video in the
// extra media, no background rule) through Project → recent file; Advanced mode; helpers on window.__t16.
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
// A session left from an earlier check run: don't save it, open the file as saved.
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
const H = {
  wait,
  eng,
  proj,
  btn: (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t),
  set: (el, value) => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value))
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  },
  open: async (id) => {
    const head = document.querySelector(`section[data-section="${id}"] .section-toggle`)
    if (head && head.getAttribute('aria-expanded') !== 'true') head.click()
    await wait(400)
    return document.querySelector(`section[data-section="${id}"]`)
  },
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(400) },
  bg: () => proj().render.effects?.background ?? null,
  items: () => proj().arrangement.scenes.flatMap((s) => (s.bg ?? []).map((i) => ({ scene: s.id, unit: i.unit, f0: i.f0, f1: i.f1, src: i.source ? (i.source.kind === 'color' ? i.source.color : i.source.sourceId) : null }))),
  // Timeline geometry (fitted zoom): label column 46 px, 24 px right margin; band under the scene strip.
  tl: () => {
    const s = document.querySelector('.tl-scroll')
    const r = s.getBoundingClientRect()
    const dur = Math.max(proj().arrangement.duration, 1)
    const bandY = 18 + (proj().arrangement.scenes.length > 1 ? 18 : 0)
    return { s, r, x: (t) => r.left + 46 + (t / dur) * (s.clientWidth - 46 - 24), y: r.top + bandY + 9, bandY }
  },
  /** Canvas pixel (CSS px relative to the timeline) as #rrggbb. */
  pixel: (x, y) => {
    const c = document.querySelector('.tl-canvas')
    const dpr = window.devicePixelRatio || 1
    const d = c.getContext('2d').getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data
    return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
  },
  pointer: (type, x, y, extra = {}) => document.querySelector('.tl-scroll').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, ...extra })),
  /**
   * Calls the timeline's own React pointer handler (synthetic DOM pointer events stop reaching React in
   * this harness after some UI changes). `type`: PointerDown, PointerMove, PointerUp, ContextMenu.
   */
  react: (type, x, y, extra = {}) => {
    const s = document.querySelector('.tl-scroll')
    const props = s[Object.keys(s).find((k) => k.startsWith('__reactProps'))]
    props[`on${type}`]({ clientX: x, clientY: y, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, buttons: type === 'PointerUp' ? 0 : 1, pointerId: 1, button: 0, preventDefault() {}, stopPropagation() {}, ...extra })
  },
  menu: async (x, y) => {
    document.querySelector('.tl-scroll').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }))
    await wait(300)
    return [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')]
  }
}
window.__t16 = H
const p = proj()
return {
  pass: !!p && p.arrangement.scenes.length > 1 && !p.render.effects?.background && !!document.querySelector('.tl-scroll'),
  scenes: p.arrangement.scenes.length,
  duration: p.arrangement.duration,
  layerMedia: (p.layerMedia ?? []).map((m) => m.kind),
  mode: [...document.querySelectorAll('.mode-switch button')].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' || b.classList.contains('active') ? '*' : ''}`)
}
