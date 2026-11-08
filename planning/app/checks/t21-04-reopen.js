// Project ▾ → Open recent → Beach opens the renamed file.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const dir = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t21\\'
const menuBtn = [...document.querySelectorAll('.topbar button')].find((b) => b.textContent.startsWith('Project'))
menuBtn.click()
await sleep(200)
const entry = [...document.querySelectorAll('[role="menuitem"]')].find((b) => b.title === dir + 'Beach.montage.json')
const label = entry?.textContent ?? null
entry?.click()
await sleep(1500)
const shown = document.querySelector('.save-status .project-name')?.textContent
const status = document.querySelector('.save-status .status-text')?.textContent
const notice = document.querySelector('.notice, .toast')?.textContent ?? null
return { label, shown, status, notice, pass: !!entry && shown === 'Beach' && status === 'Saved' }
