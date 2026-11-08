// A drag that ends without a drop (Esc) clears the highlight and the note.
const H = window.__t7
await H.seek(1)
const card = H.cards()[1]
const dt = H.startDrag(card)
await H.over(dt, 0.7, 0.5)
const during = { label: H.label(), highlight: H.highlight() }
H.end(card, dt)
await H.wait(200)
return { during, after: { label: H.label(), highlight: H.highlight() }, pass: !!during.label && !!during.highlight && H.label() === null && H.highlight() === null }
