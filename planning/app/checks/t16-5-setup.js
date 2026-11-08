// B5 setup: from the B2–B4 test project, save a copy whose project background video plays its sound
// (t16-2\t16-5-bgsound.montage.json), and report the background file's audio facts.
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\'
const FILE = T + 't16-2\\bg.montage.json'
const OUT = T + 't16-2\\t16-5-bgsound.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
if (!opened || opened.error) return { pass: false, why: 'open failed', opened }
const p = opened.project
const bgv = (p.layerMedia ?? []).find((m) => m.id === 'bgv')
const rule = { pick: 'single', options: [{ kind: 'media', sourceId: 'bgv' }], fit: 'fill', end: 'loop', sound: true }
const q = { ...p, render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: { mode: 'override', value: rule } } } }
let saved = null
try {
  saved = await window.api.saveProject(q, { filePath: OUT })
} catch (err) {
  return { pass: false, why: String(err) }
}
return { pass: !!saved, saved, bgv: bgv && { path: bgv.path, kind: bgv.kind, hasAudio: bgv.hasAudio, naturalDuration: bgv.naturalDuration } }
