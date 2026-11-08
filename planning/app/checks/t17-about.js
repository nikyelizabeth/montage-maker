const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
const byText = (sel, t) => [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').trim().startsWith(t))
const settings = byText('button', 'Settings')
if (!settings) return { error: 'no Settings button', buttons: [...document.querySelectorAll('button')].slice(0, 20).map((b) => b.textContent.trim()) }
click(settings)
await sleep(300)
const item = [...document.querySelectorAll('[role=menuitem], button')].find((e) => (e.textContent || '').includes('About and updates'))
if (!item) return { error: 'no menu item' }
click(item)
await sleep(600)
const dlg = document.querySelector('.updates-dialog')
if (!dlg) return { error: 'no dialog' }
const before = dlg.innerText
const check = byText('.updates-dialog button', 'Check for updates')
click(check)
await sleep(5000)
const after = document.querySelector('.updates-dialog').innerText
const status = document.querySelector('.updates-status')?.innerText ?? null
return { before, status, after, unsigned: /not code-signed/.test(after), noChecksumClaim: /doesn.t prove who made it/.test(after) }
