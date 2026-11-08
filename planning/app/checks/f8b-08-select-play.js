// F8b: select panel 1, click panel 4 (selection moves, nothing resized), tiny press-move on the body stays a click, Esc deselects,
// playback hides the handles and pause shows them again, Draw panel hides them.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const B = window.__b
const eng = window.__mmPreview
const lay = () => JSON.stringify(eng.project.arrangement.scenes[0].layout).slice(0, 45)
const st = () => ({ handles: document.querySelectorAll('.pdirect-handle').length, card: document.querySelector('.panel-card-head strong')?.textContent ?? null })
const frameBox = () => { const r = document.querySelector('.pdirect-frame')?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top)] : null }
const out = { layoutStart: lay() }
B.lh.scrollIntoView({ block: 'center' }); await wait(200)
await B.click(0.25, 0.25); out.p1 = { ...st(), at: frameBox() }
await B.click(0.75, 0.75); out.p4 = { ...st(), at: frameBox() }
await B.click(0.75, 0.75, 2, 1); out.p4tiny = { ...st(), at: frameBox(), layout: lay() }
out.layoutAfterClicks = lay()
// Esc on the preview deselects.
B.lh.focus(); B.lh.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(300)
out.afterEsc = st()
await B.click(0.25, 0.25); out.reselect = st()
const shot = {}
eng.play(); await wait(900); out.playing = st()
eng.pause(); await wait(500); out.paused = st()
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Draw panel')?.click(); await wait(400)
out.drawMode = st()
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Draw panel')?.click(); await wait(400)
out.drawOff = st()
// click empty space: the black margin left of the picture area isn't a panel, so use a point outside every panel: the gutter between panels.
return out
