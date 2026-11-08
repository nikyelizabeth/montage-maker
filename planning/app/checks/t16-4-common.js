// B4: shared definitions for the t16-4 checks, run first (`node cdp.mjs t16-4-common.js -`); sets window.__t164.
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\'
const FILE = T + 't16-2\\bg.montage.json'
const bg = (more) => ({ pick: 'single', options: [{ kind: 'media', sourceId: 'bgv' }], fit: 'fill', end: 'loop', ...more })
const tx = (kind) => ({ mode: 'override', value: { pick: 'single', options: [{ kind, duration: 0.6 }] } })
// Mixed: photo3 clips (4:3) cropped to about the panel's shape and panels on Adaptive, so they Fill
// (cover) while the portrait photos next to them stay Fit with bars: joins between contain and cover.
function mixed(p) {
  const a = structuredClone(p.arrangement)
  const crop = { x: 0.1667, y: 0, w: 0.6667, h: 1 }
  for (const s of a.scenes) for (const pn of s.panels) for (const c of pn.clips) if (c.sourceId === 'a2' || c.sourceId === 'a5') c.crop = crop
  return { ...p, arrangement: { ...a, edited: true }, panels: p.panels.map((x) => ({ ...x, fit: 'adaptive' })) }
}
function variant(base, v) {
  const src = v.mixed ? mixed(base) : base
  const effects = { ...(src.render.effects ?? {}), background: { mode: 'override', value: v.rule }, ...(v.transition ? { transition: v.transition } : {}) }
  return { ...src, render: { ...src.render, effects, ...(v.base ? { background: v.base } : {}) } }
}
const VARIANTS = {
  'p2-on': { rule: bg({}), transition: tx('dissolve'), out: T + 't16-3\\out\\t16-3-p2-on.mp4' },
  'p2-wipe': { rule: bg({}), transition: tx('radialWipe'), out: T + 't16-3\\out\\t16-3-p2-wipe.mp4' },
  'mix-dissolve': { rule: bg({}), transition: tx('dissolve'), mixed: true, out: T + 't16-4\\out\\t16-4-mix-dissolve.mp4' },
  'mix-wipe': { rule: bg({}), transition: tx('radialWipe'), mixed: true, out: T + 't16-4\\out\\t16-4-mix-wipe.mp4' }
}
async function openBase() {
  const settings = await window.api.getSettings()
  await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
  const opened = await window.api.openRecent(FILE)
  return opened && !opened.error ? opened.project : null
}
window.__t164 = { T, FILE, VARIANTS, variant, openBase, bg, tx }
return { ok: true, variants: Object.keys(VARIANTS) }
