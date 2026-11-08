// B10: an overlay on one clip stays inside it. Select scene 1's first P1 clip (0–2 s) in the timeline,
// put L1 on it (Shows on → Selected clip), trim its end past the clip (clamped at 2 s), shorten it to
// 1 s and push it right (clamped: 1–2 s). Then lock it: a drag changes nothing.
const H = window.__t16
const g = H.tl()
const ovH = 2 * 16 + 2
const rowY = (r) => g.r.top + g.s.clientHeight - ovH + 1 + r * 16 + 8
const drag = async (r, from, to) => {
  H.react('PointerMove', g.x(from), rowY(r), { buttons: 0 })
  H.react('PointerDown', g.x(from), rowY(r), { altKey: true })
  for (let i = 1; i <= 5; i++) {
    H.react('PointerMove', g.x(from + ((to - from) * i) / 5), rowY(r), { altKey: true })
    await H.wait(60)
  }
  H.react('PointerUp', g.x(to), rowY(r), { altKey: true })
  await H.wait(300)
}
const L = (id) => H.layers().find((l) => l.id === id)
const res = {}
// Click the clip (P1 row: ruler 18 + scenes 18 + backgrounds 18, rows 24 high).
const py = g.r.top + 54 + 12
H.react('PointerDown', g.x(1), py)
H.react('PointerUp', g.x(1), py)
await H.wait(300)
const sec = document.querySelector('[data-section="layers"]')
const rows = [...sec.querySelectorAll('.layer-list li')]
rows[1]?.click()
await H.wait(300)
const insp = sec.querySelector('.layer-inspector select')
const opt = [...insp.options].find((o) => o.value.startsWith('clip|'))
res.option = opt?.textContent
if (!opt) return { pass: false, why: 'no clip option', options: [...insp.options].map((o) => o.textContent) }
H.choose(insp, opt.value)
await H.wait(400)
res.onClip = L('L1')
await drag(1, 1.99, 3.5)
res.past = L('L1')
await drag(1, 1.99, 1)
res.short = L('L1')
await drag(1, 0.5, 4.5)
res.pushed = L('L1')
H.react('PointerMove', g.x(1.5), rowY(1), { buttons: 0 })
res.tip = g.s.title
// Lock it from the list; a drag then changes nothing and the tip says why.
const lockBtn = [...sec.querySelectorAll('.layer-list li')][1]?.querySelectorAll('button')[1]
lockBtn?.click()
await H.wait(300)
const before = JSON.stringify(L('L1'))
await drag(1, 1.5, 0.2)
res.lockedSame = JSON.stringify(L('L1')) === before
H.react('PointerMove', g.x(1.5), rowY(1), { buttons: 0 })
res.lockedTip = { cursor: g.s.style.cursor, tip: g.s.title }
lockBtn?.click()
await H.wait(300)
const near = (a, b) => Math.abs(a - b) < 0.05
res.pass =
  res.onClip.target === 'clip' && near(res.onClip.start, 0) && near(res.onClip.duration, 2) &&
  near(res.past.duration, 2) && near(res.short.duration, 1) && near(res.pushed.start, 1) && near(res.pushed.duration, 1) &&
  /On a clip/.test(res.tip) && res.lockedSame && res.lockedTip.cursor === 'pointer' && /Locked for editing/.test(res.lockedTip.tip)
return res
