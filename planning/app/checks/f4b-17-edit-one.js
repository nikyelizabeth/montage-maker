const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const imgs = () => [...document.querySelectorAll('img.scene-shot')]
const before = imgs().map((i) => i.src.length + ':' + i.src.slice(-30))
const changes = {}
const obs = new MutationObserver((ms) => { for (const m of ms) { const k = imgs().indexOf(m.target); changes[k] = (changes[k] ?? 0) + 1 } })
imgs().forEach((i) => obs.observe(i, { attributes: true, attributeFilter: ['src'] }))
// Edit scene 3 only: pine-forest.jpg's own filter (media card #3).
const cards = [...document.querySelectorAll('select')].filter((s) => /Filter/.test(s.options[0]?.text ?? ''))
const sel = cards[2]
const opts = [...sel.options].map((o) => o.text)
const target = [...sel.options].find((o) => /sepia|mono|black|grey|gray|vivid|warm|cool/i.test(o.text)) ?? sel.options[1]
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, target.value)
sel.dispatchEvent(new Event('change', { bubbles: true }))
const t0 = performance.now()
await wait(7000)
obs.disconnect()
const after = imgs().map((i) => i.src.length + ':' + i.src.slice(-30))
const diff = before.map((b, i) => (b !== after[i] ? i + 1 : null)).filter(Boolean)
return { opts: opts.slice(0, 6), chose: target.text, changedTiles: diff, srcMutations: changes, tiles: after.length, playhead: e.now(), playing: !!e.playing }
