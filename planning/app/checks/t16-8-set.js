// B8: give the montage a background set through its card (In order: a colour and the background video,
// a new one every 2 s, dissolves between them), then read the Backgrounds band: the first block is drawn
// in the set's colour, the second (the video) in the video colour with its thumbnail, and transitions.
const H = window.__t16
if (!H) return { pass: false, why: 'run t16-8-setup first' }
const fx = await H.open('effects')
const card = () => fx.querySelector('.effects-panel .bg-card fieldset.scope-card')
const bar = fx.querySelector('.effects-panel .scope-bar')
if (bar) H.btn('Whole montage', bar)?.click()
await H.wait(300)
const ov = H.btn('On', card()) ?? H.btn('Override', card())
if (ov && !ov.disabled) ov.click()
await H.wait(300)
const kinds = card().querySelector('[aria-label="Background: kind"]')
if (!kinds) return { pass: false, why: 'no kind buttons', html: card()?.textContent.slice(0, 300) }
H.btn('Colour', kinds).click()
await H.wait(300)
H.set(card().querySelector('.bg-rule input[type="color"]'), '#cc2222')
await H.wait(300)
H.btn('Set', card().querySelector('[aria-label="Background: kind"]')).click()
await H.wait(300)
H.btn('In order', card().querySelector('[aria-label="Background set: order"]')).click()
await H.wait(300)
H.set(card().querySelector('select[aria-label="Background 2: kind"]'), 'media')
await H.wait(300)
const unit = [...card().querySelectorAll('label.field')].find((l) => l.textContent.includes('New background'))?.querySelector('select')
H.set(unit, 'interval')
await H.wait(300)
const secs = [...card().querySelectorAll('label.field')].find((l) => l.querySelector('span')?.textContent === 'Seconds')?.querySelector('input')
H.set(secs, '2')
await H.wait(300)
const tx = [...card().querySelectorAll('fieldset.bg-nested legend input[type="checkbox"]')].find((i) => i.closest('label').textContent.includes('Transitions between'))
if (tx && !tx.checked) tx.click()
await H.wait(1200)
const g = H.tl()
const r = H.bg()?.value
const items = H.items()
// Hover one third into the first two items: the band's tooltip names what it shows (the drawing is
// in the screenshot; thumbnails make the canvas unreadable to scripts).
const fps = H.proj().render.fps
const tip = async (it) => {
  H.react('PointerMove', g.x((it.f0 + (it.f1 - it.f0) / 3) / fps), g.y, { buttons: 0 })
  await H.wait(150)
  return g.s.title
}
const first = await tip(items[0])
const second = await tip(items.find((i) => i.f0 >= 2 * fps - 1))
H.react('PointerMove', g.x(0.01), g.r.top + 5, { buttons: 0 })
return {
  rule: { pick: r?.pick, unit: r?.unit, interval: r?.interval, options: r?.options, transition: !!r?.transition },
  items: items.slice(0, 5),
  first,
  second,
  pass: r?.pick === 'cycle' && r?.unit === 'interval' && r?.interval === 2 && !!r?.transition && /^Colour #cc2222\nMontage background\n0:00–0:02 · Every 2 s \(part 1\)/.test(first) && !/Colour/.test(second) && /Montage background/.test(second) && items.length >= 3
}
