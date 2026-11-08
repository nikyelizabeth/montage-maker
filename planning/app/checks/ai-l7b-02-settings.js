// Opens Preferences, shows the Online assistant section (off by default), scrolls it into view.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
if (!document.querySelector('#prefs-title')) {
  const more = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '⋯')
  click(more)
  await wait(300)
  const item = [...document.querySelectorAll('button,[role=menuitem]')].find((b) => /Preferences/.test(b.textContent))
  if (!item) return { menu: [...document.querySelectorAll('button,[role=menuitem]')].map((b) => b.textContent.trim()).slice(0, 40) }
  click(item)
  await wait(500)
}
const sec = document.querySelector('[data-testid=online-assistant-settings]')
sec?.scrollIntoView({ block: 'center' })
await wait(200)
return {
  found: !!sec,
  heading: sec?.querySelector('h3')?.textContent,
  enabled: sec?.querySelector('input[type=checkbox]')?.checked,
  state: document.querySelector('[data-testid=online-assistant-state]')?.textContent,
  keyType: sec?.querySelector('input[type=password]')?.type
}
