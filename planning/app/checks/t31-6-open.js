// Open a saved test project through Project -> recent (isolated test data only).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t22\\p2.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...(settings.ui.recent ?? []).filter((f) => f !== OUT)] } })
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Project')?.click()
await wait(400)
let item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === OUT)
if (!item) {
  const sub = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => /recent/i.test(b.textContent))
  sub?.click()
  sub?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await wait(400)
  item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === OUT)
}
if (!item) return { pass: false, why: 'recent item not found', menu: [...document.querySelectorAll('button, [role=menuitem]')].map((b) => b.textContent.trim()).slice(0, 30) }
item.click()
await wait(1500)
const dlg = [...document.querySelectorAll('button')].find((b) => /Discard|Don.t save|Open anyway/i.test(b.textContent))
const dlgText = dlg?.textContent
dlg?.click()
await wait(3000)
const e = window.__mmPreview
const p = e?.project
return { dlgText, scenes: p?.arrangement?.scenes?.map((s) => s.panels.length), duration: p?.arrangement?.duration, layout: p?.render?.layout, media: p?.media?.map((m) => m.name + ':' + m.kind), clips: p?.arrangement?.scenes?.[0]?.panels?.map((q) => q.clips.map((c) => c.sourceId + '@' + c.start + '+' + c.duration)), dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 100)) }
