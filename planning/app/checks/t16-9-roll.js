// B9: roll. (1) Click the "Scenes" label to switch to roll; drag scene 1's end (0:04, after the ripple
// check) back to 0:03: scene 2 grows to 3 s, total stays 6 s, undo step "Roll scenes". Undo, switch back.
// (2) Ripple mode with Alt held: drag 0:04 → 0:04.5: scene 2 becomes 1.5 s, starting 0.5 s later in its lanes.
const H = window.__t16
const g = H.tl()
const res = {}
const before = H.scenes()
res.before = before.map((s) => [s.start, s.duration])
H.react('PointerMove', g.r.left + 10, g.y, { buttons: 0 })
res.labelTip = g.s.title
H.react('PointerDown', g.r.left + 10, g.y)
H.react('PointerUp', g.r.left + 10, g.y)
await H.wait(300)
H.react('PointerMove', g.r.left + 10, g.y, { buttons: 0 })
res.labelTipRoll = g.s.title
H.react('PointerDown', g.x(4), g.y)
for (const t of [3.8, 3.4, 3.0]) {
  H.react('PointerMove', g.x(t), g.y)
  await H.wait(120)
}
H.react('PointerUp', g.x(3), g.y)
await H.wait(500)
res.roll = H.scenes()
res.rollDuration = H.proj().arrangement.duration
res.rollUndo = H.undoLabel()
await H.wait(200)
await H.undo()
res.undone = JSON.stringify(H.scenes()) === JSON.stringify(before)
// Back to ripple.
H.react('PointerDown', g.r.left + 10, g.y)
H.react('PointerUp', g.r.left + 10, g.y)
await H.wait(300)
H.react('PointerDown', g.x(4), g.y)
for (const t of [4.2, 4.5]) {
  H.react('PointerMove', g.x(t), g.y, { altKey: true })
  await H.wait(120)
}
H.react('PointerUp', g.x(4.5), g.y, { altKey: true })
await H.wait(500)
res.alt = H.scenes()
res.altUndo = H.undoLabel()
await H.wait(300)
const [r1, r2] = res.roll
const [a1, a2] = res.alt
res.pass =
  /ripples/.test(res.labelTip) && /rolls/.test(res.labelTipRoll) &&
  r1.duration === 3 && r2.start === 3 && r2.duration === 3 && Math.abs(res.rollDuration - 6) < 1e-6 && r2.fixed && /Roll scenes/.test(res.rollUndo ?? '') && res.undone &&
  a1.duration === 4.5 && a2.start === 4.5 && a2.duration === 1.5 && a2.offsets.every((o) => o === 0.5) && /Roll scenes/.test(res.altUndo ?? '')
return res
