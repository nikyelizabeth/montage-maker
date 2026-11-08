const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(2000)
const p0 = window.__mmPreview?.project
;[...document.querySelectorAll('button, [role="button"]')].find((b) => /^4\s*Preview/.test(b.textContent.trim()))?.click()
await wait(2500)
const e = window.__mmPreview
e.pause()
const res = {}
for (const [k, t] of [['still', 0.6], ['animated', 1.8], ['zero', 3.0]]) {
  e.seek(t)
  await wait(900)
  const cv = [...document.querySelectorAll('canvas')].filter((c) => c.width > 200).sort((a, b) => b.width * b.height - a.width * a.height)[0]
  const g = document.createElement('canvas'); g.width = 32; g.height = 18
  const c2 = g.getContext('2d', { willReadFrequently: true }); c2.drawImage(cv, 0, 0, 32, 18)
  const d = c2.getImageData(0, 0, 32, 18).data
  let nonBlack = 0
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) nonBlack++
  res[k] = { t, now: e.now(), nonBlack }
}
return { media: p0?.media?.map((m) => [m.name, m.kind, m.naturalDuration]), dur: e.project.arrangement.duration, res }
