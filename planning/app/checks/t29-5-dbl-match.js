// Docked: double-click a clip (jump + select), then open "Select matching" and read where its list sits.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click()
await wait(1500)
eng.pause(); eng.seek(1); await wait(500)
const s = document.querySelector('.tl-scroll')
const r = s.getBoundingClientRect()
const label = 47
// P1 row: first clip row under the Bgs row; probe a few y values for a clip.
const t0 = eng.getState().time
const x = r.left + label + (r.width - label) * 0.5
let hit = null
for (const dy of [34, 40, 46, 52, 58, 64, 70, 80, 90]) {
  s.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: x, clientY: r.top + dy, detail: 2 }))
  await wait(400)
  const t = eng.getState().time
  if (t !== t0) { hit = { dy, t }; break }
}
const matchBtn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Select matching'))
const enabled = matchBtn && !matchBtn.disabled
let list = null
if (enabled) {
  matchBtn.click()
  await wait(400)
  const l = document.querySelector('.tl-menu-list')
  const lb = l?.getBoundingClientRect(), bb = matchBtn.getBoundingClientRect()
  list = l ? { btn: [Math.round(bb.top), Math.round(bb.bottom)], list: [Math.round(lb.top), Math.round(lb.bottom), Math.round(lb.left), Math.round(lb.right)], inner: [innerWidth, innerHeight], opensDown: lb.top >= bb.bottom - 1, inside: lb.top >= 0 && lb.bottom <= innerHeight && lb.left >= 0 && lb.right <= innerWidth } : 'no list'
}
return { t0, hit, selectMatchingEnabled: enabled, list, pos: [r.left, r.top, r.width, r.height] }
