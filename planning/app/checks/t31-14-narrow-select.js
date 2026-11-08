const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const sel = document.querySelector('select[aria-label="Playback speed"]')
const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
set.call(sel, '0.25'); sel.dispatchEvent(new Event('change', { bubbles: true }))
await wait(400)
const s = window.__mmPreview.getState()
document.querySelector('button[aria-label="Play"]')?.click(); await wait(800)
const s2 = window.__mmPreview.getState()
document.querySelector('button[aria-label="Pause"]')?.click(); await wait(300)
const s3 = window.__mmPreview.getState()
return { selValue: sel.value, rate: s.rate, playing2: s2.playing, time2: +s2.time.toFixed(2), paused: !s3.playing, win: [innerWidth, innerHeight] }
