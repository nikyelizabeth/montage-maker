// B8: click a block in the Backgrounds band: it is selected and the Effects section shows the background
// card of its scope (the montage). Then give scene 2 its own colour through the card, click its block:
// the Effects panel switches to the Scene scope with scene 2 picked.
const H = window.__t16
const g = H.tl()
const fps = H.proj().render.fps
const click = async (t) => {
  const x = g.x(t)
  H.react('PointerDown', x, g.y)
  H.react('PointerUp', x, g.y)
  await H.wait(700)
}
// Fold the Effects section first, so the click has to open it.
const fx = document.querySelector('section[data-section="effects"]')
const head = fx?.querySelector('.section-toggle')
if (head && head.getAttribute('aria-expanded') === 'true') head.click()
await H.wait(300)
await click(0.5)
const sec = document.querySelector('section[data-section="effects"]')
const active = () => [...sec.querySelectorAll('.scope-bar button')].find((b) => b.classList.contains('active'))?.textContent.trim()
const res = { openAfterClick: !sec.classList.contains('closed'), scope1: active(), card1: !!sec.querySelector('.bg-card') }
// Scene 2's own background: Scene scope, pick scene 2, Override, a colour.
H.btn('Scene', sec.querySelector('.scope-bar')).click()
await H.wait(300)
const sceneSel = sec.querySelector('select[title^="The scene whose effects"]')
H.set(sceneSel, H.proj().arrangement.scenes[1].id)
await H.wait(300)
const card = sec.querySelector('.bg-card fieldset.scope-card')
H.btn('Override', card)?.click()
await H.wait(300)
H.btn('Colour', card.querySelector('[aria-label="Background: kind"]'))?.click()
await H.wait(300)
H.set(card.querySelector('.bg-rule input[type="color"]'), '#2244cc')
await H.wait(500)
// Back to the montage scope and scene 1, then click scene 2's block in the band.
H.set(sceneSel, H.proj().arrangement.scenes[0].id)
H.btn('Whole montage', sec.querySelector('.scope-bar')).click()
await H.wait(300)
const s2 = H.proj().arrangement.scenes[1]
await click(s2.start + s2.duration / 2)
const sel2 = sec.querySelector('select[title^="The scene whose effects"]')
res.scope2 = active()
res.scene2 = sel2?.value
res.items = H.items()
await H.wait(300)
const g2 = H.tl()
H.react('PointerMove', g2.x(s2.start + s2.duration / 2), g2.y, { buttons: 0 })
res.tip2 = g2.s.title
res.pass =
  res.openAfterClick && res.scope1 === 'Whole montage' && res.card1 && res.scope2 === 'Scene' && res.scene2 === s2.id &&
  res.items.filter((i) => i.scene === s2.id).every((i) => i.src === '#2244cc') && /Own background of Scene 2/.test(res.tip2)
sec.querySelector('.bg-card')?.scrollIntoView({ block: 'center' })
return res
