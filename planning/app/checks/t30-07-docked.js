const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = () => window.__mmPreview
const vis = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent !== null)
const btnText = (t) => vis('button').find((b) => b.textContent.trim() === t)
btnText('Use the defaults')?.click(); await wait(800)
btnText('Finish')?.click(); await wait(500)
vis('button[aria-label="Close"], .modal-backdrop button').find((b) => b.getAttribute('aria-label') === 'Close' || b.textContent.trim() === '✕')?.click()
await wait(400)
btnText('4 Preview')?.click(); await wait(800)
const out = {}
e().pause(); e().seek(3.2); await wait(800)
const decks = () => [...e().videos.decks.flat()].filter(Boolean)
// Which deck is showing the clip at 3.2 s (the one nearest the panel's expected time).
const cts = () => decks().map((d) => +d.el.currentTime.toFixed(3))
const before = cts()
vis('button[aria-label="Reverse"]')[0].click()
await wait(1200)
const mid = { time: +e().now().toFixed(3), cts: cts(), paused: decks().map((d) => d.el.paused), skipped: e().getState().skipped, dir: e().getState().dir }
await wait(600)
vis('button[aria-label="Pause"]')[0]?.click()
await wait(400)
const settled = await e().settled(3000)
const after = { time: +e().now().toFixed(3), cts: cts(), settled }
out.before = before; out.mid = mid; out.after = after
out.clockMoved = +(3.2 - after.time).toFixed(3)
// currentTime of the deck in use should have moved by about the same amount (within a clip).
out.deckMoved = before.map((b, i) => +(b - after.cts[i]).toFixed(3))
// Music is silent in reverse: no music element plays.
out.musicPlaying = [...document.querySelectorAll('audio')].some((a) => !a.paused)
// Play after reverse runs forwards.
vis('button[aria-label="Play"]')[0]?.click(); await wait(500)
out.afterPlay = { dir: e().getState().dir, playing: e().getState().playing }
vis('button[aria-label="Pause"]')[0]?.click()
await wait(300)
// Reverse from 0 starts at the end; Stop resets direction.
e().seek(0); await wait(300)
vis('button[aria-label="Reverse"]')[0].click(); await wait(500)
out.fromZero = { time: +e().now().toFixed(2), dir: e().getState().dir, playing: e().getState().playing }
vis('button[aria-label="Stop"]')[0]?.click(); await wait(400)
out.afterStop = { time: e().now(), dir: e().getState().dir, playing: e().getState().playing, rate: e().getState().rate }
// Leave a reverse run at 0.5x for the screenshot.
e().seek(15); await wait(300)
vis('button[aria-label="Slower"]')[0]?.click(); await wait(100); vis('button[aria-label="Slower"]')[0]?.click(); await wait(100)
vis('button[aria-label="Reverse"]')[0].click(); await wait(1000)
out.shot = { time: +e().now().toFixed(2), rate: e().getState().rate, dir: e().getState().dir, skipped: e().getState().skipped }
return out
