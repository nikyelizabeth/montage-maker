// Project ▾ → Rename…, type "Beach", Enter: the file is renamed in its folder, the recent list and autosave follow.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const dir = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t21\\'
const menuBtn = [...document.querySelectorAll('.topbar button')].find((b) => b.textContent.startsWith('Project'))
menuBtn.click()
await sleep(200)
const item = [...document.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.startsWith('Rename'))
const itemTip = item?.title ?? null
item.click()
await sleep(200)
const input = document.querySelector('.project-name-input')
const focused = document.activeElement === input
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
set.call(input, 'Beach')
input.dispatchEvent(new Event('input', { bubbles: true }))
await sleep(50)
input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
await sleep(1500)
const shown = document.querySelector('.save-status .project-name')?.textContent
const missing = await window.api.findMissing([dir + 'Trip.montage.json', dir + 'Beach.montage.json'])
const settings = await window.api.getSettings()
const session = await window.api.getSession()
return {
  itemTip,
  focused,
  shown,
  missing,
  recent: settings.ui.recent,
  sessionFile: session?.filePath ?? null,
  pass:
    focused &&
    shown === 'Beach' &&
    missing.length === 1 &&
    missing[0] === dir + 'Trip.montage.json' &&
    settings.ui.recent[0] === dir + 'Beach.montage.json' &&
    !settings.ui.recent.includes(dir + 'Trip.montage.json') &&
    session?.filePath === dir + 'Beach.montage.json' &&
    /rename it again to undo/.test(itemTip ?? '')
}
