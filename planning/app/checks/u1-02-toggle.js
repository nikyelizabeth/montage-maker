// Finishes setup later, changes interval + auto-download in Preferences -> Updates, reads the saved view back.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const link = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Finish later')
if (link) { link.click(); await wait(500) }
const sec = document.querySelector('[data-testid="update-settings"]')
sec.scrollIntoView()
const sel = sec.querySelector('select')
const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
set.call(sel, '60')
sel.dispatchEvent(new Event('change', { bubbles: true }))
await wait(300)
const box = [...sec.querySelectorAll('label.field')].find((l) => l.textContent.startsWith('Automatically download')).querySelector('input')
box.click()
await wait(400)
const v = await window.api.updates.get()
sec.scrollIntoView()
return { settings: v.settings, stableOnly: v.stableOnly, setupOpen: !!document.querySelector('h2')?.textContent.includes('Set up') }
