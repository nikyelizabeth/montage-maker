const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
e.seek?.(3.0)
await wait(1500)
const cv = [...document.querySelectorAll('canvas')].filter((c) => c.width > 200).sort((a, b) => b.width * b.height - a.width * a.height)[0]
const t = document.createElement('canvas')
t.width = 64; t.height = 36
const g = t.getContext('2d', { willReadFrequently: true })
const sig = () => {
  g.drawImage(cv, 0, 0, 64, 36)
  const d = g.getImageData(0, 0, 64, 36).data
  let h = 0
  for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0
  return h
}
const log = []
let last = null
const t0 = performance.now()
const sample = () => {
  const s = sig(), n = Math.round(e.now() * 100) / 100
  const k = s + '/' + n
  if (k !== last) { log.push({ ms: Math.round(performance.now() - t0), hash: s, now: n }); last = k }
}
sample()
const cards = [...document.querySelectorAll('select')].filter((s) => /Filter/.test(s.options[0]?.text ?? ''))
const sel = cards[7]
const opt = [...sel.options].find((o) => /Sepia/.test(o.text))
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, opt.value)
sel.dispatchEvent(new Event('change', { bubbles: true }))
let clicked = null
while (performance.now() - t0 < 6000) {
  sample()
  await wait(16)
}
return { log, hasCanvas: !!cv, finalNow: e.now(), playing: !!e.playing }
