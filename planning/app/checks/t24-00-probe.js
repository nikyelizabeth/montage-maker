// T24: where the app is, and the B2 test project (scenes, panels, clip times) the exports start from.
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\bg.montage.json'
const settings = await window.api.getSettings()
if (!settings) return { locked: true, h: [...document.querySelectorAll('h1,h2')].map((h) => h.textContent) }
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
if (!opened || opened.error) return { open: false, error: opened?.error }
const p = opened.project
const perf = await window.api.perf.hardware()
return {
  mode: settings.ui.mode ?? settings.ui.startMode,
  res: p.render.resolution,
  fps: p.render.fps,
  format: p.render.format,
  duration: p.arrangement.duration,
  scenes: p.arrangement.scenes.map((s) => ({ start: s.start, d: s.duration, card: !!s.card, panels: s.panels.map((x) => x.clips.map((c) => [c.sourceId, c.start, c.duration])) })),
  effects: p.render.effects ? Object.keys(p.render.effects) : null,
  encoder: perf?.budget?.encoder,
  segEncoder: perf?.budget?.segmentEncoder,
  hwState: perf?.hardware?.state,
  formatTests: (perf?.hardware?.formatTests ?? []).map((t) => `${t.id}:${t.ok}`),
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => t && t.length < 25).slice(0, 30)
}
