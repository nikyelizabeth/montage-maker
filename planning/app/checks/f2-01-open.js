// F2: open planning/spikes/tm/f1.montage.json via Project -> recent, open the Storyboard.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\f1.montage.json'
await wait(1500)
const nameBox = [...document.querySelectorAll('input')].find((i) => /Sam/.test(i.placeholder))
if (nameBox) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(nameBox, 'Tester')
  nameBox.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(1000)
}
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
const btnStarts = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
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
await wait(3000)
const e = window.__mmPreview
e.pause()
const sb = [...document.querySelectorAll('button')].find((b) => b.getAttribute('title')?.startsWith('Storyboard'))
if (sb && sb.getAttribute('aria-pressed') !== 'true') sb.click()
await wait(6000)
const p = e.project
return {
  scenes: p.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, dur: s.duration, panels: s.panels.length, card: !!s.card })),
  shots: document.querySelectorAll('img.scene-shot').length,
  tiles: document.querySelectorAll('.sb-tile').length
}
