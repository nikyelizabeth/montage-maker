// Closes first-run setup if shown, opens the ⋯ menu -> Preferences, and reads the Updates section.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
const modalButtons = () => [...document.querySelectorAll('.modal button')].map((b) => b.textContent.trim())
const before = modalButtons()
for (const t of ['Skip', 'Not now', 'Close', 'Cancel']) {
  if (document.querySelector('.modal') && btn(t)) { btn(t).click(); await wait(400) }
}
btn('⋯').click()
await wait(300)
const items = [...document.querySelectorAll('[role="menuitem"], .menu button, .menu-item')].map((b) => b.textContent.trim())
const prefs = [...document.querySelectorAll('[role="menuitem"], .menu button, .menu-item, button')].find((b) => b.textContent.trim().startsWith('Preferences'))
prefs?.click()
await wait(600)
const sec = document.querySelector('[data-testid="update-settings"]')
sec?.scrollIntoView()
await wait(300)
return { before, items, found: !!sec, text: sec?.innerText ?? null }
