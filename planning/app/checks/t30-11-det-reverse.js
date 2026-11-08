// Runs in the detached Timeline window: its Reverse button sends a command; the editor owns the clock.
// Repeats reverse/pause at different phases to catch a lost "paused" message.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const vis = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent !== null)
const out = { hasReverse: vis('button[aria-label="Reverse"]').length, runs: [] }
const readout = () => vis('[aria-label="Reverse playback"]').map((x) => x.textContent)
for (const hold of [400, 530, 677, 810, 1200]) {
  vis('button[aria-label="Reverse"]')[0].click()
  await wait(hold)
  const during = { badge: readout(), pressed: vis('button[aria-label="Reverse"]')[0].getAttribute('aria-pressed') }
  vis('button[aria-label="Pause"]')[0]?.click()
  await wait(700)
  out.runs.push({ hold, during, afterBadge: readout(), afterPressed: vis('button[aria-label="Reverse"]')[0].getAttribute('aria-pressed'), playBtn: vis('button[aria-label="Play"]').length })
}
return out
