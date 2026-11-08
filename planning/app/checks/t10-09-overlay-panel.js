// (Rectangle from t10-08 selected.) Put it in panel 1 of scene 1: a far drag keeps it inside the
// panel; the preview card's Reset position puts it back; once locked it neither drags nor nudges and
// Reset is disabled. Then every overlay step is undone.
const H = window.__t10
await H.seek(3)
const L = () => H.proj().arrangement.layers.at(-1)
const box = () => { const l = L(); return { x: +l.x.toFixed(5), y: +l.y.toFixed(5), w: +l.w.toFixed(5), h: +l.h.toFixed(5), target: l.target, panel: l.panel ?? null } }
const scope = [...document.querySelectorAll('.layer-inspector select')].find((s) => [...s.options].some((o) => o.value === 'frame'))
if (!scope) return { pass: false, why: 'no Shows on select' }
const sceneId = H.proj().arrangement.scenes[0].id
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(scope, `${sceneId}|0`)
scope.dispatchEvent(new Event('change', { bubbles: true }))
await H.wait(300)
const res = { inPanel: box() }
// Panel 1 is the left half: frame box = (x*0.5, y, w*0.5, h).
const fb = () => { const b = box(); return [b.x * 0.5 + b.w * 0.25, b.y + b.h / 2] }
await H.drag(fb(), [0.97, fb()[1]], {}, 12)
res.farRight = box()
await H.drag(fb(), [0.03, 0.03], {}, 12)
res.farUp = box()
// Click it (no move): the card lists what is under the point; choose the overlay, then Reset position.
await H.clickPic(...fb())
await H.wait(450)
const chip = [...document.querySelectorAll('.panel-card-picks button')].find((b) => b.textContent.startsWith('Overlay: Rectangle'))
chip?.click()
await H.wait(200)
res.cardHead = H.card()?.querySelector('strong')?.textContent ?? null
H.cardBtn('Reset position')?.click()
await H.wait(250)
res.reset = box()
res.undoReset = H.undoLabel()
// Lock it in Overlays.
document.querySelector('button[aria-label="Lock Rectangle"]')?.click()
await H.wait(250)
res.locked = !!L().locked
const before = JSON.stringify(box())
await H.drag(fb(), [fb()[0] + 0.1, fb()[1] + 0.1])
H.root().focus()
H.key(H.root(), 'ArrowRight')
await H.wait(200)
res.lockedMoved = JSON.stringify(box()) !== before
res.lockNote = H.badge()
res.resetDisabled = H.cardBtn('Reset position')?.disabled ?? null
// Undo every overlay step (unlock, reset, moves, scope, nudges, add).
for (let i = 0; i < 40 && /layer|rectangle|lock/i.test(H.undoLabel() ?? ''); i++) await H.undo()
res.layersLeft = (H.proj().arrangement.layers ?? []).length
res.pass =
  res.inPanel.target === 'panel' && res.inPanel.panel === 0 &&
  res.farRight.x === 0.7 && res.farUp.x === 0 && res.farUp.y === 0 &&
  res.cardHead === 'Overlay: Rectangle' && res.reset.x === 0.35 && res.reset.y === 0.35 && res.undoReset === 'Undo Reset layer position (Ctrl+Z)' &&
  res.locked && !res.lockedMoved && res.lockNote.some((t) => /locked/.test(t)) && res.layersLeft === 0
return res
