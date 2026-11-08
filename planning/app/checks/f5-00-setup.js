// F5b setup: open the B6 test project (several scenes, a background video "bgv" in the extra media, no background rule)
// through Project -> recent; Advanced mode; helpers on window.__f5.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-6.montage.json'
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
;[...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')?.click()
await wait(400)
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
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
const proj = () => window.__mmPreview.project
window.__f5 = {
  wait,
  proj,
  stack: () => {
    const b = proj().render.effects?.background
    return b ? { mode: b.mode, v: b.value } : null
  },
  ops: (name, args) => window.__mmOps.apply({ v: 1, label: name, ops: [{ id: 'a', op: name, args }] }, 'user'),
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(400) },
  /** Calls the timeline's own React handlers (clientX/Y are viewport coordinates). type: PointerDown, ContextMenu... */
  react: (type, x, y, extra = {}) => {
    const s = document.querySelector('.tl-scroll')
    const props = s[Object.keys(s).find((k) => k.startsWith('__reactProps'))]
    props[`on${type}`]({ clientX: x, clientY: y, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, buttons: 1, pointerId: 1, button: 0, preventDefault() {}, stopPropagation() {}, ...extra })
  },
  pixel: (x, y) => {
    const c = document.querySelector('.tl-canvas')
    const dpr = window.devicePixelRatio || 1
    const d = c.getContext('2d').getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data
    return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
  }
}
const p = proj()
return { pass: !!p && p.arrangement.scenes.length > 1 && !!document.querySelector('.tl-scroll'), scenes: p.arrangement.scenes.length, duration: p.arrangement.duration, layerMedia: (p.layerMedia ?? []).map((m) => `${m.id}:${m.kind}`), bg: p.render.effects?.background ?? null }
