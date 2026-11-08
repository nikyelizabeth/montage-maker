// F8b: dismiss the name prompt, open planning/spikes/tm/f1.montage.json through Project -> recent, Advanced mode, pause at 1 s.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\f1.montage.json'
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
await wait(500)
;[...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')?.click()
await wait(400)
const btnStarts = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btnStarts('Project')?.click()
await wait(400)
let item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === FILE)
if (!item) {
  const sub = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => /recent/i.test(b.textContent))
  sub?.click()
  sub?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await wait(400)
  item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === FILE)
}
if (!item) return { pass: false, why: 'recent item not found' }
item.click()
await wait(1500)
;[...document.querySelectorAll('button')].find((b) => /^Don.t save$/.test(b.textContent.trim()))?.click()
await wait(1500)
const adv = [...document.querySelectorAll('.mode-switch button')].find((b) => /advanced/i.test(b.textContent))
if (adv && adv.getAttribute('aria-pressed') !== 'true' && !adv.classList.contains('active')) adv.click()
await wait(800)
const eng = window.__mmPreview
eng.pause(); eng.seek(1); await wait(700)
const p = eng.project
return { scenes: p.arrangement.scenes.length, layout: p.render.layout, layoutRef: JSON.stringify(p.arrangement.scenes[0].layout), panels: p.arrangement.scenes[0].panels.length, media: p.media.length }
