// G2: right-click the centre of the Preview (panel 5, on top, empty/black over four photos), use the real menu: Send backward.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
eng.pause()
eng.seek(1)
await eng.settled(8000)
const sc = () => eng.project.arrangement.scenes[0]
const px = () => {
  const c = eng.canvas
  const g = c.getContext('2d', { willReadFrequently: true })
  const x = Math.round(c.width / 2)
  const y = Math.round(c.height / 2)
  const d = g.getImageData(x, y, 1, 1).data
  return [d[0], d[1], d[2]]
}
const before = { z: sc().panels.map((q) => q.z ?? null), centre: px() }
const root = document.querySelector('[role="application"][aria-label^="Preview picture"]')
const r = root.getBoundingClientRect()
const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
root.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ...at }))
await wait(500)
const items = () => [...document.querySelectorAll('[role="menuitem"], .menu button')]
const arrange = items().find((e) => e.textContent.trim().startsWith('Arrange'))
arrange?.click()
await wait(300)
const names = items().map((e) => ({ t: e.textContent.trim().slice(0, 40), d: e.disabled || e.getAttribute('aria-disabled') === 'true' })).filter((x) => /forward|backward|front|back/i.test(x.t))
const send = items().find((e) => e.textContent.trim().startsWith('Send backward'))
send?.click()
await wait(900)
await eng.settled(8000)
const after = { z: sc().panels.map((q) => q.z ?? null), centre: px() }
return { before, names, clickedSend: !!send, after }
