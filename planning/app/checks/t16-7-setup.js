// B7 setup: open the B6 test project (t16-6.montage.json: several scenes, a background video in the
// extra media, no background rule) through Project → recent file, and put helpers on window.__t16.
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
await wait(2500)
const eng = () => window.__mmPreview
const proj = () => eng().project
const H = {
  wait,
  eng,
  proj,
  btn: (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t),
  /** Sets a React-controlled select or input the way a user's change does. */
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
  scenes: () => proj().arrangement.scenes.map((s) => ({ id: s.id, start: +s.start.toFixed(3), dur: +s.duration.toFixed(3), card: s.card ?? null, panels: s.panels.map((p) => p.clips.length), fx: s.effects ? Object.keys(s.effects) : [] })),
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(300) },
  seek: async (t) => { eng().pause(); eng().seek(t); await wait(500) },
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  cards: () => [...document.querySelectorAll('.panel.library .card')],
  startDrag: (card) => { const dt = new DataTransfer(); card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt })); return dt },
  over: async (dt, fx, fy) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); const ev = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: p.x, clientY: p.y }); el.dispatchEvent(ev); await wait(120); return { prevented: ev.defaultPrevented } },
  drop: async (dt, fx, fy) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: p.x, clientY: p.y })); await wait(400) },
  end: (card, dt) => card.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }))
}
window.__t16 = H
const p = proj()
return {
  pass: !!p && p.arrangement.scenes.length > 1 && !p.render.effects?.background,
  file: FILE,
  scenes: H.scenes().length,
  layerMedia: (p.layerMedia ?? []).map((m) => m.kind),
  mode: [...document.querySelectorAll('.mode-switch button')].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' || b.classList.contains('active') ? '*' : ''}`)
}
