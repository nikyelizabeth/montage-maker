const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = () => window.__mmPreview
const vis = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent !== null)
const out = {}
// Close the tutorial if it is open.
vis('button').find((b) => /^(Close|✕|×)$/.test(b.textContent.trim()))?.click()
await wait(300)
e().pause(); e().seek(20); await wait(800)
out.bars = vis('[aria-label="Transport"]').length
const rev = vis('button[aria-label="Reverse"]')[0]
out.hasReverse = !!rev
const samples = []
rev.click()
const t0 = performance.now()
for (let i = 0; i < 12; i++) {
  await wait(150)
  const s = e().getState()
  const vids = [...e().videos.decks.flat()].filter(Boolean).map((d) => ({ paused: d.el.paused, ct: +d.el.currentTime.toFixed(3) }))
  samples.push({ ms: Math.round(performance.now() - t0), time: +e().now().toFixed(3), playing: s.playing, dir: s.dir, skipped: s.skipped, anyPlaying: vids.some((v) => !v.paused) })
}
out.samples = samples
out.badge = vis('.transport-bar [aria-label="Reverse playback"]').map((x) => x.textContent)
out.pressed = vis('button[aria-label="Reverse"]').map((b) => b.getAttribute('aria-pressed'))
out.decreasing = samples.every((s, i) => i === 0 || s.time < samples[i - 1].time)
out.anyNativePlay = samples.some((s) => s.anyPlaying)
out.wallVsClock = { wall: samples[samples.length - 1].ms / 1000, clock: +(20 - samples[samples.length - 1].time).toFixed(3) }
// Pause: the frame on screen must settle on the exact one for the paused time.
vis('button[aria-label="Pause"]')[0]?.click()
await wait(300)
out.settled = await e().settled(3000)
out.afterPause = { ...e().getState(), time: +e().now().toFixed(3) }
return out
