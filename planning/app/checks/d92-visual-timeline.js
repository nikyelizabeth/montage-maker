// D9-2: large generated project (planning/app/t31-d92-make.mjs), visual timeline: scroll/zoom timing.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const raf = () => new Promise((r) => requestAnimationFrame(() => r()))
const out = {}
for (let i = 0; i < 40 && !document.querySelector('.tl-scroll'); i++) await sleep(500)
const sc = document.querySelector('.tl-scroll')
out.found = !!sc
if (!sc) return out
const sel = document.querySelector('select.tl-visual')
out.hasSelect = !!sel
const setVisual = async (v) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
  setter.call(sel, v)
  sel.dispatchEvent(new Event('change', { bubbles: true }))
  await sleep(600)
}
const timeFrames = async (n, step) => {
  const times = []
  for (let i = 0; i < n; i++) {
    sc.scrollLeft = sc.scrollLeft + step
    const t = performance.now()
    await raf()
    await raf()
    times.push(performance.now() - t)
  }
  times.sort((a, b) => a - b)
  return { median: +times[times.length >> 1].toFixed(1), p95: +times[Math.floor(times.length * 0.95)].toFixed(1), max: +times[times.length - 1].toFixed(1) }
}
const zoomIn = async (times) => {
  for (let i = 0; i < times; i++) {
    sc.dispatchEvent(new WheelEvent('wheel', { deltaY: -240, ctrlKey: true, clientX: 600, clientY: 300, bubbles: true, cancelable: true }))
    await sleep(60)
  }
}
out.rowsScroll = sc.scrollWidth
await setVisual('off')
out.compactFit = await timeFrames(30, 400)
await setVisual('medium')
out.visualFit = await timeFrames(30, 400)
await zoomIn(18)
await sleep(1500)
out.contentW = sc.scrollWidth
out.visualZoomed = await timeFrames(60, 150)
const t = performance.now()
await zoomIn(1)
await raf()
await raf()
out.zoomStepMs = +(performance.now() - t).toFixed(1) - 60
await sleep(1500)
out.heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null
return out
