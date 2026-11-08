// D9-3: storyboard strip on a large project: tiles virtualised, click selects scene + moves playhead, reorder via button is one undo step.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
for (let i = 0; i < 40 && !document.querySelector('.tl-scroll'); i++) await sleep(500)
const btn = [...document.querySelectorAll('.tl-toolbar button')].find((b) => b.textContent.trim() === 'Storyboard')
out.hasButton = !!btn
if (!btn) return out
btn.click()
await sleep(1200)
const strip = document.querySelector('.sb-strip')
out.found = !!strip
if (!strip) return out
out.listLabel = strip.getAttribute('aria-label')
out.tilesInDom = document.querySelectorAll('.sb-tile').length
out.withPictures = document.querySelectorAll('.sb-tile img').length
strip.scrollLeft = 124 * 40
await sleep(800)
out.afterScrollTiles = document.querySelectorAll('.sb-tile').length
out.scrollW = strip.scrollWidth; out.sl = strip.scrollLeft
const tile = [...document.querySelectorAll(".sb-tile")][4] ?? document.querySelector(".sb-tile")
if (!tile) return out
const label = tile.querySelector('b').textContent
tile.click()
await sleep(600)
out.clicked = label
out.selected = document.querySelectorAll('.sb-tile.on').length
out.nowTile = document.querySelector('.sb-tile.now b')?.textContent
const mv = [...document.querySelectorAll('.sb-tools button')]
out.moveButtons = mv.length
mv[1]?.click()
await sleep(600)
out.afterMoveFirstTiles = [...document.querySelectorAll('.sb-tile b')].slice(3, 7).map((b) => b.textContent + (b.closest('.sb-tile').classList.contains('on') ? '*' : ''))
return out
