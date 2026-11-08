const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const st = () => { const s = e.getState(); return { rate: s.rate, time: +s.time.toFixed(2), playing: s.playing, now: +e.now().toFixed(2) } }
const out = { href: location.href.slice(-40) }
e.seek(2); await wait(300); out.afterSeek2 = st()
out.stopSrc = String(e.stop).slice(0, 300)
e.pause(); await wait(200); out.afterPause = st()
e.seek(0); await wait(300); out.afterSeek0 = st()
e.seek(2); await wait(300)
e.stop(); await wait(300); out.afterStop = st()
return out
