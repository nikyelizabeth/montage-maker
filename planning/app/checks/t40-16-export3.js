// T40: set To = 3 s in the Part export and start the export; poll the jobs until it finishes.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dlg = () => [...document.querySelectorAll('[role=dialog]')].find((d) => d.innerText.startsWith('Export video'))
const to = [...dlg().querySelectorAll('input[type=number]')].find((i) => i.title.startsWith('Where the export ends'))
const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
setter.call(to, '3')
to.dispatchEvent(new Event('input', { bubbles: true }))
to.dispatchEvent(new Event('change', { bubbles: true }))
await wait(500)
const out = { to: to.value, range: dlg().innerText.match(/\d+:\d+ of \d+:\d+|[\d:.]+ of [\d:.]+/)?.[0] }
const go = [...dlg().querySelectorAll('button')].filter((b) => b.innerText.trim() === 'Export').pop()
out.disabled = go.disabled
go.click()
await wait(3000)
out.afterClick = (document.querySelector('[role=dialog]')?.innerText ?? '').slice(0, 400)
return out
