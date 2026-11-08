// B6: Effects → Scene: Scene 1 gets its own red background (Override → Colour), scene 2 keeps the
// montage's; then Quick mode shows the Background card (kinds only, no Advanced fields).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const setValue = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
const panel = document.querySelector('.effects-panel')
if (!panel) return { pass: false, why: 'effects not open' }
const btnIn = (root, t) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
btnIn(panel.querySelector('.scope-bar'), 'Scene').click()
await wait(400)
const sceneSel = panel.querySelector('.field select')
const card = () => document.querySelector('.effects-panel .bg-card fieldset.scope-card')
// Start from no scene rule (an earlier run may have left one).
const reset = btnIn(card(), 'Reset')
if (reset && !reset.disabled) reset.click()
await wait(300)
const res = { scene: sceneSel?.selectedOptions[0]?.textContent, badge: card()?.querySelector('.fx-badge')?.textContent }
btnIn(card(), 'Override').click()
await wait(300)
btnIn(card().querySelector('[aria-label="Background: kind"]'), 'Colour').click()
await wait(300)
const colour = [...card().querySelectorAll('label.field')].find((l) => l.querySelector('span')?.textContent === 'Colour')?.querySelector('input')
setValue(colour, '#ff0000')
await wait(600)
card().scrollIntoView({ block: 'start' })
const scenes = e.project.arrangement.scenes
res.sceneRule = scenes[0].effects?.background ?? null
res.resolved = scenes.map((s) => (s.bg ?? []).map((i) => (i.source ? (i.source.kind === 'color' ? i.source.color : i.source.sourceId) : null)))
res.badgeAfter = card()?.querySelector('.fx-badge')?.textContent
res.pass = res.sceneRule?.mode === 'override' && !res.sceneRule.value.overrides && !res.sceneRule.value.unit && res.resolved[0].every((x) => x === '#ff0000') && res.resolved[1].length > 0 && res.resolved[1].every((x) => x !== '#ff0000') && res.badgeAfter === 'Set here'
return res
