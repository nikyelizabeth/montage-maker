const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const form = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add' )
const root = form?.closest('section,div.card,details,div')
if (form) form.scrollIntoView({ block: 'center' })
await sleep(300)
const add = async () => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add'); if (b) b.click(); await sleep(500) }
await add()
await add()
const sc = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Add scene'))
if (sc) { sc.click(); await sleep(300) }
await add()
const rm = [...document.querySelectorAll('button')].filter((b) => /remove|delete/i.test(b.textContent + b.getAttribute('aria-label')))
if (rm[0]) rm[0].scrollIntoView({ block: 'center' })
return { form: !!form, html: (form?.parentElement?.parentElement?.outerHTML || '').slice(0, 1500), rm: rm.map((b) => b.textContent.trim() + '|' + b.className).slice(0, 10) }
