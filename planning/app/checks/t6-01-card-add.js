// Card "Add text here" (panel, whole frame): a text at the playhead, selected, editor open.
const H = window.__t6
await H.seek(2)
const n0 = H.texts().length
const out = { n0 }
const one = async (fx, fy, label) => {
  await H.clickPic(fx, fy)
  const btn = H.cardBtn(label)
  if (!btn) return { error: 'no card button ' + label, card: H.card()?.innerText }
  btn.click()
  await H.wait(400)
  const ts = H.texts()
  const t = ts.at(-1)
  const F = Math.round(H.time() * 30)
  const ta = H.area()
  const r = {
    added: ts.length - n0,
    target: t.target,
    atPlayhead: t.start * 30 <= F + 1e-6 && F < (t.start + t.span) * 30,
    start: t.start, span: t.span, time: H.time(),
    editorOpen: !!ta, editorFocused: document.activeElement === ta, editorValue: ta?.value,
    undo: H.undoLabel()
  }
  // Esc: editor closes, the text stays selected (its box shows).
  H.key(ta, 'Escape')
  await H.wait(250)
  r.selectedAfterEsc = !!H.box()
  r.pass = r.target === (label.includes('panel') ? 'panel' : 'frame') && r.atPlayhead && r.editorOpen && r.editorFocused && r.selectedAfterEsc && /Add text/.test(r.undo ?? '')
  return r
}
out.panel = await one(0.25, 0.6, 'Add text here (panel')
out.frame = await one(0.6, 0.62, 'Add text here (whole frame')
out.frame.added = H.texts().length - n0
out.pass = !!(out.panel.pass && out.frame.pass)
return out
