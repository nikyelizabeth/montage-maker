// Card actions on the selected text: Reset position, layer order (model and drawn pixels), Delete key, Remove text.
const H = window.__t6
const out = {}
const id = H.proj().arrangement.texts.at(-1).id
const me = () => H.proj().arrangement.texts.find((x) => x.id === id)
const idx = () => H.proj().arrangement.texts.findIndex((x) => x.id === id)
const openCard = async () => {
  const b = H.selBox()
  const p = H.at(b.x + b.w / 2, b.y + b.h / 2)
  const el = document.elementFromPoint(p.x, p.y)
  H.ptr(el, 'pointerdown', p.x, p.y); H.ptr(el, 'pointerup', p.x, p.y, { buttons: 0 })
  await H.wait(600)
  return !!H.cardBtn('Reset position')
}
// Reset position.
out.cardOpen = await openCard()
const before = { ...me() }
H.cardBtn('Reset position').click(); await H.wait(300)
const r = me()
out.reset = { from: [before.x, before.y, before.w, before.h].map((v) => +v.toFixed(4)), to: [r.x, r.y, r.w, r.h].map((v) => +v.toFixed(4)), undo: H.undoLabel() }
H.cardBtn('Reset position').click(); await H.wait(300)
out.reset.secondIsNoop = H.undoLabel() === out.reset.undo && me().x === r.x
out.reset.ok = out.cardOpen && (r.x !== before.x || r.y !== before.y || r.w !== before.w || r.h !== before.h) && /Reset text position/.test(out.reset.undo ?? '') && out.reset.secondIsNoop
// Layer order: put it over the "Hello T6" text (drag its centre onto that text's centre), compare pixels there.
const other = H.proj().arrangement.texts.find((x) => x.blocks[0].text === 'Hello T6')
const oc = [other.x + other.w / 2, other.y + other.h / 2]
const m = me()
await H.drag([m.x + m.w / 2, m.y + m.h / 2], oc, {}, 10)
const region = { x: other.x, y: other.y, w: other.w, h: other.h }
await H.wait(300)
const top = H.grab(region)
out.order = { startIndex: idx(), last: H.proj().arrangement.texts.length - 1, forwardDisabledAtTop: !!H.cardBtn('Forward')?.disabled }
H.cardBtn('To back').click(); await H.wait(500)
const back = H.grab(region)
out.order.afterToBack = idx()
out.order.undo = H.undoLabel()
out.order.backwardDisabledAtBottom = !!H.cardBtn('Backward')?.disabled
out.order.pixelsChangedToBack = H.diff(top, back)
H.cardBtn('Forward').click(); await H.wait(300)
out.order.afterForward = idx()
H.cardBtn('To front').click(); await H.wait(500)
out.order.afterToFront = idx()
out.order.pixelsVsStart = H.diff(top, H.grab(region))
out.order.ok = out.order.startIndex === out.order.last && out.order.forwardDisabledAtTop && out.order.afterToBack === 0 && /Send text to back/.test(out.order.undo ?? '') &&
  out.order.backwardDisabledAtBottom && out.order.afterForward === 1 && out.order.afterToFront === out.order.last && out.order.pixelsChangedToBack > 0.003 && out.order.pixelsVsStart < 0.001
// Delete key, then undo; then the card's Remove text, then undo.
H.root().focus()
H.key(H.root(), 'Delete'); await H.wait(300)
out.del = { gone: !me(), undo: H.undoLabel(), boxGone: !H.box() }
await H.undo()
out.del.back = !!me()
// Select it again (click its box on the picture) and use Remove text.
H.cardBtn('Reset position') || (await (async () => { const b = me(); const p = H.at(b.x + b.w / 2, b.y + b.h / 2); const el = document.elementFromPoint(p.x, p.y); H.ptr(el, 'pointerdown', p.x, p.y); H.ptr(el, 'pointerup', p.x, p.y, { buttons: 0 }); await H.wait(600) })())
const rm = H.cardBtn('Remove text')
out.remove = { button: !!rm, cardText: H.card()?.innerText.split('\n')[0] }
rm?.click(); await H.wait(300)
out.remove.gone = !me()
out.remove.undo = H.undoLabel()
await H.undo()
out.remove.backAfterUndo = !!me()
out.del.ok = out.del.gone && /Delete text/.test(out.del.undo ?? '') && out.del.boxGone && out.del.back
out.remove.ok = out.remove.button && out.remove.gone && /Delete text/.test(out.remove.undo ?? '') && out.remove.backAfterUndo
out.pass = out.reset.ok && out.order.ok && out.del.ok && out.remove.ok
return out
