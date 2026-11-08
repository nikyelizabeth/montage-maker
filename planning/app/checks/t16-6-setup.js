// B6 setup: from the B2–B5 test project, save t16-6.montage.json without any background rule (the
// background video stays in the extra media), plus t16-6-newer.montage.json marked version 99, then open
// t16-6.montage.json through Project → recent file.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\'
const FILE = T + 'bg.montage.json'
const OUT = T + 't16-6.montage.json'
const NEWER = T + 't16-6-newer.montage.json'
const opened = await window.api.openRecent(FILE)
if (!opened || opened.error) return { pass: false, why: 'open failed', opened }
const p = opened.project
const fx = { ...(p.render.effects ?? {}) }
delete fx.background
const scenes = p.arrangement.scenes.map((s) => {
  if (!s.effects?.background) return s
  const e = { ...s.effects }
  delete e.background
  return { ...s, effects: e }
})
const q = { ...p, render: { ...p.render, effects: fx }, arrangement: { ...p.arrangement, scenes } }
let saved = null
try {
  saved = await window.api.saveProject(q, { filePath: OUT })
  await window.api.saveProject({ ...q, version: 99 }, { filePath: NEWER })
} catch (err) {
  return { pass: false, why: String(err) }
}
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, NEWER, ...settings.ui.recent.filter((f) => f !== OUT && f !== NEWER)] } })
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
if (!item) return { pass: false, why: 'recent item not found' }
item.click()
await wait(2500)
const e = window.__mmPreview
return {
  pass: !!saved && !e?.project?.render?.effects?.background && (e?.project?.layerMedia ?? []).length > 0,
  layerMedia: (e?.project?.layerMedia ?? []).map((m) => ({ id: m.id, kind: m.kind })),
  scenes: e?.project?.arrangement?.scenes?.length,
  mode: document.querySelector('.mode-switch, [aria-label*="mode" i]')?.textContent?.slice(0, 40) ?? null
}
