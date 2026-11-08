const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const item = [...document.querySelectorAll('[role="menuitem"], .menu button')].find((e) => e.textContent.trim().startsWith('u2-test'))
item?.click()
await wait(2500)
// "Unsaved changes" guard for the earlier unsaved layout change: discard it.
const dlg = document.querySelector('.modal')
const names = [...(dlg?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim())
return { item: !!item, dlg: dlg?.innerText?.slice(0, 200) ?? null, names, head: document.body.innerText.slice(0, 120) }
