// B9: right-click the scene strip: "When a scene gets longer" lists the four choices (Add more media
// ticked); choosing Hold saves stretchFill 'hold'; a ripple drag of scene 1's end (0:04.5 → 0:05.5)
// then holds the last pictures (no new clips). Screenshot with the menu open.
const H = window.__t16
const g = H.tl()
const res = {}
const items = await H.menu(g.x(1), g.y)
res.labels = items.map((b) => b.textContent.trim())
const shot = new Promise((r) => setTimeout(r, 10))
await shot
const hold = items.find((b) => /Hold$/.test(b.textContent.trim()))
res.found = !!hold
// Leave the menu up briefly for the screenshot? The screenshot is taken at the end, so reopen after.
hold?.click()
await H.wait(400)
res.fill = H.proj().arrangement.stretchFill ?? null
res.undo = H.undoLabel()
const before = H.scenes()
H.react('PointerDown', g.x(4.5), g.y)
for (const t of [5.0, 5.5]) {
  H.react('PointerMove', g.x(t), g.y)
  await H.wait(120)
}
H.react('PointerUp', g.x(5.5), g.y)
await H.wait(500)
res.after = H.scenes()
const p1 = H.proj().arrangement.scenes[0].panels[0]
res.lastHold = +p1.clips[p1.clips.length - 1].hold.toFixed(3)
const again = await H.menu(g.x(1), g.y)
res.labelsAfter = again.map((b) => b.textContent.trim()).filter((t) => /Add more|Repeat|Hold|Show background/.test(t))
res.pass =
  res.labels.some((l) => /When a scene gets longer/.test(l)) && res.labels.some((l) => /^✓ Add more media/.test(l)) && res.found && res.fill === 'hold' && /When a scene gets longer: Hold/.test(res.undo ?? '') &&
  res.after[0].duration === 5.5 && JSON.stringify(res.after[0].clips) === JSON.stringify(before[0].clips) && res.lastHold >= 1 - 1e-6 &&
  res.labelsAfter.some((l) => /^✓ Hold/.test(l))
return res
