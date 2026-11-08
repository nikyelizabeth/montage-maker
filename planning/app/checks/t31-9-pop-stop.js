const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const t = (s) => [...document.querySelectorAll('button[title]')].find((b) => b.title.startsWith(s))
const st = () => { const s = window.__mmPreview.getState(); return { rate: s.rate, time: +s.time.toFixed(2), playing: s.playing } }
const out = { s0: st() }
t('Play the montage')?.click(); await wait(1200); out.playing = st()
const b = t('Stop:'); out.stopBtn = !!b
b?.click(); await wait(300); out.after300 = st()
await wait(1200); out.after1500 = st()
return out
