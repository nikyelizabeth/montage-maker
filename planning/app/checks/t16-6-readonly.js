// B6: a project file marked as made by a newer version (version 99) opens read-only: a banner says
// why and offers Save as…; opening another project removes the banner.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\'
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
async function openRecent(file) {
  btn('Project')?.click()
  await wait(400)
  const item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === file)
  if (!item) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    return false
  }
  item.click()
  await wait(2500)
  return true
}
const bar = () => document.querySelector('.read-only-bar')
// Throw away the recovered session's changes first if asked (only the isolated test data).
const keep = [...document.querySelectorAll('.recovery-bar button')].find((b) => b.textContent.trim() === 'Keep changes')
keep?.click()
await wait(300)
if (!(await openRecent(T + 't16-6-newer.montage.json'))) return { pass: false, why: 'newer file not in the recent list' }
// An unsaved-changes dialog may ask first.
const discard = [...document.querySelectorAll('button')].find((b) => /^(Don.t save|Discard)/.test(b.textContent.trim()))
if (discard) {
  discard.click()
  await wait(2500)
}
const res = { banner: bar()?.textContent ?? null, saveAs: !!bar()?.querySelector('button'), title: document.querySelector('.project-name, .topbar-title')?.textContent ?? null }
// Screenshot now (banner visible) is taken after return; reopen the normal file in a separate step.
res.pass = !!res.banner && /newer version/.test(res.banner) && res.saveAs
return res
