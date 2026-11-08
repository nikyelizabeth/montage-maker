// S2c: poll suggestions until the number of items with auto tags stops growing (each call also refreshes the score dump).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const seen = []
let same = 0
for (let i = 0; i < 40; i++) {
  const s = await window.api.library.suggestList()
  seen.push(s.titles.length)
  if (seen.length > 1 && seen[seen.length - 1] === seen[seen.length - 2]) same++
  else same = 0
  if (same >= 3) break
  await wait(10000)
}
return { seen, status: await window.api.library.indexStatus() }
