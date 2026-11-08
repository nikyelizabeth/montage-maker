// Home page "Add account" in legacy mode: opens the app, then the Add account dialog with the existing Set up profiles flow.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
document.querySelector('[data-tile="add-account"]').click()
await sleep(1500)
const dlg = document.querySelector('[aria-labelledby="addacc-title"]')
return { dialog: !!dlg, text: dlg?.innerText ?? null }
