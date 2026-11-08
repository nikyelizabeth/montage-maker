// F1: Esc during a held drag takes the drag back (no panel added, mode stays); Esc again leaves the mode; leave focus.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const key = (el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
const root = document.querySelector('.layer-handles')
key(root)
await wait(300)
const afterFirst = { band: !!document.querySelector('.draw-band'), mode: root.className.includes('adding'), panels: eng.project.arrangement.scenes[0].panels.length }
window.__f1.release()
await wait(300)
const afterRelease = { panels: eng.project.arrangement.scenes[0].panels.length }
key(root)
await wait(300)
const afterSecond = { mode: root.className.includes('adding') }
document.querySelector('button[aria-label="Focus preview"]')?.click()
await wait(500)
return { afterFirst, afterRelease, afterSecond, focusLeft: !document.querySelector('.preview.focus') }
