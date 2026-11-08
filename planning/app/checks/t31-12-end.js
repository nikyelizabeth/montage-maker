const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const st = () => { const s = e.getState(); return { rate: s.rate, time: +s.time.toFixed(2), playing: s.playing, dir: s.dir, dur: s.duration, gain: e.music?.monitor?.gain?.value ?? null } }
const out = { href: location.href.slice(-12) }
const gains = {}
e.pause(); e.seek(0)
for (const r of [0.25, 0.5, 1, 1.5, 2, 4]) { e.setRate(r); await wait(250); gains[r] = e.music?.monitor?.gain?.value ?? null }
out.gainByRate = gains
// Rate change at a clip end: play at 2x from 3.5 s (clip boundary at 4 s), switch to 0.5x at ~3.9 s, then to 4x.
e.setRate(2); e.seek(3.4); void e.play(); await wait(250)
out.beforeBoundary = st()
e.setRate(0.5); await wait(100); out.afterSwitch = st()
await wait(900); out.crossed = st()
e.setRate(4); await wait(300); out.at4x = st()
// Let it run into the end of the montage at 4x.
await wait(2500); out.atEnd = st()
await wait(600); out.later = st()
// Play again from the end at the same rate.
void e.play(); await wait(600); out.replay = st()
e.stop(); await wait(300); out.stopped = st()
return out
