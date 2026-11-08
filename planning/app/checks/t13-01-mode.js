// §23 Quick/Advanced: open bg.montage.json (scenes with backgrounds), add a title in Advanced with an
// Advanced-only repeat rule (every 2 scenes from 3 s) and a numeric position, then switch to Quick and
// back: the project is identical, Quick shows the rule without editing it, and Quick's preview card
// has no framing / layout editing.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\bg.montage.json'
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
const setVal = (el, v) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
}
const open = (id) => {
  const sec = [...document.querySelectorAll(`[data-section="${id}"]`)].at(-1)
  if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
  return sec
}
const field = (sec, label) => [...sec.querySelectorAll('label.field')].find((l) => l.querySelector('span')?.textContent.trim() === label)
const proj = () => window.__mmPreview.project
const out = {}

// Open the project through Project → recent, as a user would.
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, mode: 'advanced', recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
await wait(300)
btn('Project')?.click()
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
// "Don't save" if asked about the previous project.
btn("Don't save")?.click()
await wait(1500)
out.opened = { scenes: proj().arrangement.scenes.length, bg: !!proj().render.effects?.background }

// Advanced: add a title, give it an Advanced-only rule and a numeric position.
btn('Advanced').click()
await wait(1200)
out.opened.texts = (proj().arrangement.texts ?? []).length
let sec = open('text')
await wait(300)
btn('Add title', sec).click()
await wait(500)
sec = open('text')
setVal(field(sec, 'Repeat').querySelector('select'), 'scenes')
await wait(300)
setVal(field(sec, 'Every').querySelector('input'), '2')
await wait(200)
setVal(field(sec, 'From').querySelector('input'), '3')
await wait(200)
setVal(field(sec, 'Left').querySelector('input'), '33')
await wait(400)
const t = proj().arrangement.texts.at(-1)
out.rule = t.schedule
out.left = t.x
const before = JSON.stringify(proj())

// Quick.
btn('Quick').click()
await wait(1200)
const q = open('text')
await wait(300)
const qt = q && [...q.querySelectorAll('.layer-list li')].find((li) => li.textContent.includes(t.name))
qt?.click()
await wait(400)
out.quick = {
  section: !!q,
  hint: [...(q?.querySelectorAll('.hint') ?? [])].map((h) => h.textContent).find((x) => /Advanced Mode/.test(x)) ?? null,
  repeatSelect: !!field(q, 'Repeat'),
  leftField: !!field(q, 'Left'),
  addScript: !!btn('Add script', q),
  importSubtitles: !!btn('Import subtitles', q)
}
// Preview card in Quick: click a panel of the picture.
const hroot = document.querySelector('.layer-handles')
hroot.scrollIntoView({ block: 'center' })
await wait(500)
const r = hroot.getBoundingClientRect()
const px = r.left + r.width * 0.3, py = r.top + r.height * 0.5
const el = document.elementFromPoint(px, py)
const ptr = (type) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: px, clientY: py }))
ptr('pointerdown'); ptr('pointerup')
await wait(500)
const card = document.querySelector('.panel-card')
out.quickCard = card ? { frame: !!btn('Frame this clip', card), layout: !!btn('Edit layout here', card), addText: !!btn('Add text here', card) } : null
const lay = open('layout')
await wait(300)
out.quickEditInPreview = !!btn('Edit in preview', lay)
const inQuick = JSON.stringify(proj())

// Back to Advanced.
btn('Advanced').click()
await wait(1200)
const after = JSON.stringify(proj())
const a = open('text')
await wait(300)
;[...a.querySelectorAll('.layer-list li')].find((li) => li.textContent.includes(t.name))?.click()
await wait(300)
out.advanced = { from: field(a, 'From')?.querySelector('input')?.value ?? null, left: field(a, 'Left')?.querySelector('input')?.value ?? null }
out.sameInQuick = inQuick === before
out.sameAfter = after === before
out.pass =
  out.sameInQuick && out.sameAfter && out.rule?.from === 3 && out.rule?.every === 2 && !!out.quick.hint && out.quick.repeatSelect === false &&
  out.quick.leftField === false && out.quick.addScript && !out.quick.importSubtitles && out.quickCard && !out.quickCard.frame && !out.quickCard.layout && out.quickCard.addText &&
  !out.quickEditInPreview && out.advanced.from === '3'
return out
