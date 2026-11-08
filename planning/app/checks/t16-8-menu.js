// B8: right-click a background item in the band: the menu offers changes of this item, reshuffle,
// sound and the settings. "Skip this background" skips it (one undo step); "Own filter → Sepia" gives
// it its own filter; "Reshuffle this background" is one undo step; Undo brings each back.
const H = window.__t16
const g = H.tl()
const fps = H.proj().render.fps
const open = async (t) => {
  H.react('ContextMenu', g.x(t), g.y)
  await H.wait(300)
  return [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')]
}
const res = {}
// Scene 1's video item (i1, montage rule).
let items = await open(2.5)
res.labels = items.map((b) => b.textContent.trim())
items.find((b) => b.textContent.trim() === 'Skip this background (base colour)')?.click()
await H.wait(500)
res.skip = H.bg()?.value?.overrides
res.skipItems = H.items().filter((i) => i.unit === 'i1').map((i) => i.src)
res.undo1 = H.undoLabel()
items = await open(2.5)
items.find((b) => b.textContent.trim() === 'Own filter…')?.click()
await H.wait(300)
items = [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')]
res.filterLabels = items.map((b) => b.textContent.trim()).filter((l) => /Sepia|setting’s filters/.test(l))
res.filterCount = items.length
items.find((b) => b.textContent.trim() === 'Sepia')?.click()
await H.wait(500)
res.filter = H.bg()?.value?.overrides?.i1
res.undo2 = H.undoLabel()
await H.undo()
await H.undo()
res.afterUndo = H.bg()?.value?.overrides ?? null
// The menu over scene 2 (own colour): edits go to scene 2's rule, and both settings can be opened.
const s2 = H.proj().arrangement.scenes[1]
items = await open(s2.start + s2.duration / 2)
res.labels2 = items.map((b) => b.textContent.trim())
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await H.wait(200)
document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
await H.wait(200)
// Show the menu of the video item for the screenshot.
await open(2.5)
res.pass =
  ['Use a colour here…', 'Use a file here…', 'Skip this background (base colour)', 'Own filter…','Reshuffle this background', 'Reshuffle this scene’s backgrounds', 'Play its sound', 'Edit the montage background', 'Give this scene its own background'].every((l) => res.labels.includes(l)) &&
  res.skip?.i1?.skip === true &&
  res.skipItems.every((s) => s === null) &&
  /Skip background/.test(res.undo1 ?? '') &&
  res.filter?.filter?.[0]?.name === 'sepia' &&
  res.afterUndo === null &&
  res.labels2.includes('Edit this scene’s background') && res.labels2.includes('Edit the montage background') && !res.labels2.includes('Reshuffle this background')
return res
