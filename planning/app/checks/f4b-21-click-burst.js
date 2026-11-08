const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
e.seek?.(3.0)
await wait(1200)
const cards = [...document.querySelectorAll('select')].filter((s) => /Filter/.test(s.options[0]?.text ?? ''))
const names = ['Contrast + sharpen', 'Inverted colors', 'Color boost']
cards.forEach((sel, i) => {
  if (i === 3 || i === 2) return
  const opt = [...sel.options].find((o) => o.text === names[i % 3])
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, opt.value)
  sel.dispatchEvent(new Event('change', { bubbles: true }))
})
const log = []
const t0 = performance.now()
let clicks = 0
while (performance.now() - t0 < 12000) {
  const n = Math.round(e.now() * 100) / 100
  if (!log.length || log[log.length - 1].now !== n) log.push({ ms: Math.round(performance.now() - t0), now: n })
  if (clicks === 0 && performance.now() - t0 > 400) {
    clicks = 1
    ;[...document.querySelectorAll('.sb-tile')][7].click()
    log.push({ ms: Math.round(performance.now() - t0), click: 'tile 8 (8.4)', nowAfterClick: Math.round(e.now() * 100) / 100 })
  }
  await wait(8)
}
return { log, finalNow: e.now(), shots: [...document.querySelectorAll('img.scene-shot')].filter((i) => i.naturalWidth > 0).length }
