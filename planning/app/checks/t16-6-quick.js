// B6: Quick mode → More options shows the Background card with the kinds only (no Advanced fields),
// under "Background, filters and transitions".
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
btn('Quick')?.click()
await wait(600)
const head = document.querySelector('section[data-section="quickAdvanced"] .section-toggle')
if (head?.getAttribute('aria-expanded') !== 'true') head?.click()
await wait(500)
const sec = document.querySelector('section[data-section="quickAdvanced"]')
const card = sec?.querySelector('.bg-card fieldset.scope-card')
if (!card) return { pass: false, why: 'no background card in Quick mode' }
card.scrollIntoView({ block: 'start' })
await wait(200)
const res = {
  heading: [...sec.querySelectorAll('h3')].map((h) => h.textContent).find((t) => t.startsWith('Background')),
  kinds: [...card.querySelectorAll('[aria-label="Background: kind"] button')].map((b) => b.textContent.trim()),
  advanced: !!card.querySelector('.bg-picture, .bg-items, .bg-nested'),
  header: card.querySelector('.scope-effective')?.textContent
}
res.pass = res.heading === 'Background, filters and transitions' && res.kinds.join() === 'Colour,Picture or video,Set' && !res.advanced
return res
