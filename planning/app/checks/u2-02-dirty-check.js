// Makes the (never saved) project dirty with a layout change, opens About and updates, checks the local feed.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('3×3')?.click()
await wait(400)
const saveState = document.querySelector('.topbar, header')?.innerText?.slice(0, 200) ?? null
btn('⋯').click()
await wait(300)
const item = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').includes('About and updates'))
if (!item) return { error: 'no About item', saveState }
item.click()
await wait(600)
btn('Check for updates', document.querySelector('.updates-dialog'))?.click()
for (let i = 0; i < 20; i++) {
  await wait(500)
  const s = document.querySelector('[data-testid="updates-status"]')?.innerText ?? ''
  if (/Update available|Unable|Up to date/.test(s)) break
}
return { saveState, status: document.querySelector('[data-testid="updates-status"]')?.innerText, notice: document.querySelector('[data-testid="update-notice"]')?.innerText ?? null }
