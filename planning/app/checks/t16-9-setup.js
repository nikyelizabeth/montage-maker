// B9 setup: open the B6 test project (t16-6.montage.json: several scenes) through Project → recent
// file; Advanced mode; helpers on window.__t16 (scene strip geometry added).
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
const H = {
  wait,
  eng,
  proj,
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(400) },
  redo: async () => { document.querySelector('button[title^="Redo"]')?.click(); await wait(400) },
  scenes: () => proj().arrangement.scenes.map((s) => ({ id: s.id, start: +s.start.toFixed(4), duration: +s.duration.toFixed(4), fixed: !!s.fixed, offsets: s.panels.map((p) => +p.offset.toFixed(4)), clips: s.panels.map((p) => p.clips.length) })),
  // Timeline geometry (fitted zoom, held during a drag): label column 46 px, 24 px right margin; scene strip under the 18 px ruler.
  tl: (dur = Math.max(proj().arrangement.duration, 1)) => {
    const s = document.querySelector('.tl-scroll')
    const r = s.getBoundingClientRect()
    return { s, r, dur, x: (t) => r.left + 46 + (t / dur) * (s.clientWidth - 46 - 24), y: r.top + 18 + 9 }
  },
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
  pass: !!p && p.arrangement.scenes.length > 1 && !!document.querySelector('.tl-scroll'),
  scenes: H.scenes(),
  duration: p.arrangement.duration,
  auto: !!p.render.autoLayout?.enabled
}
