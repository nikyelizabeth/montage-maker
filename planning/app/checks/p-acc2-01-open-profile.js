const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const more = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '⋯')
more.click()
await sleep(500)
const item = [...document.querySelectorAll('button,[role=menuitem]')].find((b) => /^Profile/.test(b.innerText.trim()))
item?.click()
await sleep(800)
const dlg = document.querySelector('[aria-labelledby="profile-title"]') || document.querySelector('.modal')
return { text: dlg?.innerText ?? null, buttons: [...(dlg?.querySelectorAll('button') ?? [])].map((b) => b.innerText.trim()) }
