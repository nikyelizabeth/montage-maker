// Open the profile (not via Add account): the picker's administrator route should still land on Add a profile.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
document.querySelector('[data-tile="me"]').click()
await sleep(2500)
const dlg = document.querySelector('[aria-labelledby="pm-title"]')
return { managerOpen: !!dlg, text: dlg?.innerText.slice(0, 300) ?? null }
