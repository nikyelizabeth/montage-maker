// B6: the montage background as a set: In order, a new background every 1 s, a file chosen from the
// extra media, and item 2 skipped in "Single backgrounds" (its resolved item shows the base colour).
// Starts by clearing Scene 1's own rule (Scene scope → Reset) so the montage rule covers everything.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const bg = () => e?.project?.render?.effects?.background?.value ?? null
const setValue = (el, v) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
const card = () => document.querySelector('.effects-panel .bg-card fieldset.scope-card')
const btnIn = (root, t) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const bar = document.querySelector('.effects-panel .scope-bar')
if (!bar || !card()) return { pass: false, why: 'effects not open (run t16-6-project first)' }
btnIn(bar, 'Scene').click()
await wait(300)
const reset = btnIn(card(), 'Reset')
if (reset && !reset.disabled) reset.click()
await wait(300)
btnIn(bar, 'Whole montage').click()
await wait(300)
btnIn(card().querySelector('[aria-label="Background: kind"]'), 'Colour').click()
await wait(300)
btnIn(card().querySelector('[aria-label="Background: kind"]'), 'Set').click()
await wait(300)
btnIn(card().querySelector('[aria-label="Background set: order"]'), 'In order').click()
await wait(300)
// Second option: a file (the background video from the extra media).
setValue(card().querySelector('select[aria-label="Background 2: kind"]'), 'media')
await wait(300)
const unit = [...card().querySelectorAll('label.field')].find((l) => l.textContent.includes('New background'))?.querySelector('select')
setValue(unit, 'interval')
await wait(300)
const secs = [...card().querySelectorAll('label.field')].find((l) => l.querySelector('span')?.textContent === 'Seconds')?.querySelector('input')
setValue(secs, '1')
await wait(500)
const details = card().querySelector('details.bg-items')
details.open = true
await wait(200)
const rows = [...details.querySelectorAll('.bg-item')]
const skip = rows[1]?.querySelector('input[type="checkbox"]')
if (skip && !skip.checked) skip.click()
await wait(600)
details.scrollIntoView({ block: 'center' })
const items = (e.project.arrangement.scenes ?? []).flatMap((s) => s.bg ?? []).map((i) => ({ unit: i.unit, f0: i.f0, src: i.source ? (i.source.kind === 'color' ? i.source.color : i.source.sourceId) : null }))
const r = bg()
const src = (u) => items.find((i) => i.unit === u)?.src
return {
  rule: { pick: r?.pick, options: r?.options, unit: r?.unit, interval: r?.interval, overrides: r?.overrides },
  rows: rows.map((x) => x.querySelector('span')?.textContent),
  items,
  pass:
    r?.pick === 'cycle' &&
    r?.unit === 'interval' &&
    r?.interval === 1 &&
    r?.options?.[0]?.kind === 'color' &&
    r?.options?.[1]?.kind === 'media' &&
    JSON.stringify(Object.keys(r?.overrides ?? {})) === '["i1"]' &&
    r.overrides.i1.skip === true &&
    src('i0') === r.options[0].color &&
    src('i1') === null &&
    src('i2') === r.options[0].color &&
    src('i3') === 'bgv'
}
