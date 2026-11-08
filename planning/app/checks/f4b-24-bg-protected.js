const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\'
const OUT = T + 'f4b-protected-bg.montage.json'
const p = window.__mmPreview.project
const prot = p.media.find((m) => /^mmlib:/.test(m.path))
const rule = { pick: 'single', options: [{ kind: 'media', sourceId: prot.id }], fit: 'fill', end: 'loop', sound: false }
const q = { ...p, render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: { mode: 'override', value: rule } } } }
const saved = await window.api.saveProject(q, { filePath: OUT }).catch((e) => 'ERR ' + e.message)
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...(settings.ui.recent ?? []).filter((f) => f !== OUT)] } })
const opened = await window.api.openRecent(OUT)
await wait(2500)
return { saved: typeof saved === 'string' ? saved : !!saved, opened: opened?.error ?? !!opened?.project, nowBg: !!window.__mmPreview.project.render?.effects?.background }
