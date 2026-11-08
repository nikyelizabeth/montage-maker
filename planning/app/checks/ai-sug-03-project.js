// AI-SUG: open the t16-6 test project, add empty inserted scenes at the start and at the end (UI form), report scenes.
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
const proj = () => window.__mmPreview.project
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const set = (el, value) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value))
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
btn('Advanced')?.click()
await wait(600)
const head = document.querySelector('section[data-section="text"] .section-toggle')
if (head && head.getAttribute('aria-expanded') !== 'true') head.click()
await wait(400)
const sec = document.querySelector('section[data-section="text"]')
const out = { added: [] }
for (const where of ['first', 'last']) {
  btn('Add scene…', sec)?.click()
  await wait(300)
  const form = sec.querySelector('.text-card-form')
  if (!form) return { pass: false, why: 'no form', out }
  const sels = () => [...form.querySelectorAll('select')]
  set(sels()[0], 'empty')
  await wait(200)
  const opts = [...sels()[1].options].map((o) => `${o.value}=${o.textContent}`)
  out.opts = opts
  set(sels()[1], where === 'first' ? 0 : sels()[1].options[sels()[1].options.length - 1].value)
  await wait(150)
  btn('Add', form)?.click()
  await wait(600)
  out.added.push(where)
}
out.scenes = proj().arrangement.scenes.map((s, i) => `${i + 1} ${s.id} ${s.duration.toFixed(2)}s ${s.card ? 'inserted' : 'media'}`)
return out
