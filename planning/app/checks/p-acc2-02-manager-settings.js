// Profile dialog -> Manage profiles… -> (Cancel the add form if shown) -> "New accounts and Guest…" -> both on -> Save.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const mp = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Manage profiles…')
mp.click()
await sleep(1200)
const dlg = () => document.querySelector('[aria-labelledby="pm-title"]')
const btn = (t) => [...(dlg()?.querySelectorAll('button') ?? [])].find((b) => b.innerText.trim() === t)
const first = dlg()?.innerText.slice(0, 200) ?? null
if (btn('Cancel')) { btn('Cancel').click(); await sleep(400) }
const ns = btn('New accounts and Guest…')
if (!ns) return { first, buttons: [...(dlg()?.querySelectorAll('button') ?? [])].map((b) => b.innerText.trim()) }
ns.click()
await sleep(400)
const radios = dlg().querySelectorAll('input[type=radio]')
radios[1].click()
const guestBox = dlg().querySelector('input[type=checkbox]')
if (!guestBox.checked) guestBox.click()
await sleep(300)
const state = { selfSignup: radios[1].checked, guest: guestBox.checked }
btn('Save').click()
await sleep(1500)
return { first, state, after: dlg()?.innerText.slice(-200) ?? null }
