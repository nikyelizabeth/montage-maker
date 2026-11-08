// B11: a set switched to "Every few seconds" without touching Seconds: the card shows 4 s, the rule
// has no interval, the resolved items are 4 s long, and the band's tooltip says "Every 4 s".
// Run after t16-6-setup.js (opens t16-6.montage.json, no background rule; Advanced mode).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const bg = () => e?.project?.render?.effects?.background?.value ?? null
const setValue = (el, v) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
const head = document.querySelector('section[data-section="effects"] .section-toggle')
if (head?.getAttribute('aria-expanded') !== 'true') head?.click()
await wait(500)
const btnIn = (root, t) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const bar = document.querySelector('.effects-panel .scope-bar')
if (!bar) return { pass: false, why: 'effects panel not open' }
btnIn(bar, 'Whole montage')?.click()
const card = () => document.querySelector('.effects-panel .bg-card fieldset.scope-card')
for (let i = 0; i < 30 && !card(); i++) await wait(100)
if (!card()) return { pass: false, why: 'no background card' }
// The montage background starts as None: switch it On.
if (!card().querySelector('[aria-label="Background: kind"]')) {
  const on = [...card().querySelectorAll('[role="group"][aria-label$=": mode"] button')].find((b) => b.textContent.trim() === 'On')
  on?.click()
  for (let i = 0; i < 20 && !card().querySelector('[aria-label="Background: kind"]'); i++) await wait(100)
}
if (!card().querySelector('[aria-label="Background: kind"]')) return { pass: false, why: 'no kind buttons', modes: [...card().querySelectorAll('button')].map((b) => b.textContent.trim()).slice(0, 10) }
btnIn(card().querySelector('[aria-label="Background: kind"]'), 'Colour').click()
await wait(300)
btnIn(card().querySelector('[aria-label="Background: kind"]'), 'Set').click()
await wait(300)
const unit = [...card().querySelectorAll('label.field')].find((l) => l.textContent.includes('New background'))?.querySelector('select')
setValue(unit, 'interval')
await wait(600)
const secs = [...card().querySelectorAll('label.field')].find((l) => l.querySelector('span')?.textContent === 'Seconds')?.querySelector('input')
card().scrollIntoView({ block: 'start' })
const fps = e.project.render.fps
const items = (e.project.arrangement.scenes ?? []).flatMap((s) => (s.bg ?? []).map((i) => ({ unit: i.unit, f0: i.f0, f1: i.f1, start: s.start })))
const firstEnd = items.find((i) => i.unit === 'i0') ? Math.max(...items.filter((i) => i.unit === 'i0').map((i) => i.f1)) : null
const header = card().querySelector('.scope-effective')?.textContent ?? ''
const r = bg()
return {
  rule: { pick: r?.pick, unit: r?.unit, interval: r?.interval ?? null },
  shown: secs?.value,
  header,
  fps,
  i0EndsAt: firstEnd,
  units: [...new Set(items.map((i) => i.unit))],
  pass: r?.unit === 'interval' && r?.interval === undefined && secs?.value === '4' && Math.abs(firstEnd - 4 * fps) <= 1 && !/every 5 s/.test(header)
}
