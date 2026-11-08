// F4: open planning/spikes/tm/f1.montage.json through Project -> recent, Advanced mode.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\f1.montage.json'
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
if (!item) return { pass: false, why: 'recent item not found', menu: [...document.querySelectorAll('[role="menuitem"], .menu button')].map((b) => b.textContent.trim()).slice(0, 20) }
item.click()
await wait(3000)
const adv = [...document.querySelectorAll('.mode-switch button')].find((b) => /advanced/i.test(b.textContent))
if (adv && adv.getAttribute('aria-pressed') !== 'true' && !adv.classList.contains('active')) adv.click()
await wait(1000)
const p = window.__mmPreview?.project
return { pass: !!p, scenes: p?.arrangement.scenes.length, dur: p?.arrangement.duration, title: document.title }
