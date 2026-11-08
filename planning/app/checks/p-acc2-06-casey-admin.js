const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const more = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '⋯')
more.click()
await sleep(500)
const item = [...document.querySelectorAll('button,[role=menuitem]')].find((b) => /^Profile/.test(b.innerText.trim()))
item?.click()
await sleep(800)
const pd = document.querySelector('[aria-labelledby="profile-title"]')
out.profileDialog = pd?.innerText ?? null
out.nameValue = pd?.querySelector('input')?.value ?? null
const mp = [...(pd?.querySelectorAll('button') ?? [])].find((b) => b.innerText.trim() === 'Manage profiles…')
out.hasManage = !!mp
if (mp) {
  mp.click()
  await sleep(1000)
  const dlg = document.querySelector('[aria-labelledby="pm-title"]')
  out.managerText = dlg?.innerText ?? null
  out.managerButtons = [...(dlg?.querySelectorAll('button') ?? [])].map((b) => b.innerText.trim())
}
return out
