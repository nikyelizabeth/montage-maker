// B6: Advanced → Effects → Whole montage: the Background card is first, shows the project's video
// background, and its kind buttons switch it to a colour, a set (random, 2 options) and back to a file.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const bg = () => e?.project?.render?.effects?.background ?? null
const head = document.querySelector('section[data-section="effects"] .section-toggle')
if (head?.getAttribute('aria-expanded') !== 'true') head?.click()
await wait(500)
const panel = document.querySelector('.effects-panel')
if (!panel) return { pass: false, why: 'effects panel not open', head: head?.outerHTML?.slice(0, 200) }
const cards = [...panel.querySelectorAll(':scope > .bg-card, :scope > fieldset.scope-card')]
const first = cards[0]
const card = panel.querySelector('.bg-card fieldset.scope-card')
if (!card) return { pass: false, why: 'no background card' }
card.scrollIntoView({ block: 'start' })
const res = { firstIsBackground: first?.classList.contains('bg-card'), legend: card.querySelector('legend')?.textContent.trim(), header: card.querySelector('.scope-effective')?.textContent, initial: bg() }
const kindBtn = (t) => [...card.querySelectorAll('[aria-label="Background: kind"] button')].find((b) => b.textContent.trim() === t)
kindBtn('Colour')?.click()
await wait(400)
res.colour = bg()
kindBtn('Set')?.click()
await wait(400)
res.set = bg()
kindBtn('Picture or video')?.click()
await wait(400)
res.media = bg()
res.fileSelect = card.querySelector('select[aria-label="Background file"]')?.selectedOptions[0]?.textContent
res.advanced = {
  fit: !!card.querySelector('.bg-picture'),
  showThrough: [...card.querySelectorAll('label')].some((l) => l.textContent.includes('Show in gaps and bars')),
  pause: [...card.querySelectorAll('label')].some((l) => l.textContent.includes('Pause while covered')),
  sound: [...card.querySelectorAll('label')].some((l) => l.textContent.includes('Play its sound')),
  items: card.querySelector('.bg-items summary')?.textContent
}
const v = (x) => x?.value
res.pass =
  res.firstIsBackground &&
  v(res.colour)?.options?.[0]?.kind === 'color' &&
  v(res.colour)?.pick === 'single' &&
  v(res.set)?.pick === 'random' &&
  v(res.set)?.options?.length === 2 &&
  v(res.media)?.options?.[0]?.kind === 'media' &&
  res.advanced.fit &&
  res.advanced.showThrough &&
  res.advanced.sound
return res
