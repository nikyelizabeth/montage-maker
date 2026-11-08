const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim().startsWith(t))
await wait(2500)
find('button', 'Finish later')?.click(); await wait(500)
const inp = document.querySelector('.modal input')
if (inp) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'T'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(200); find('button', 'Continue')?.click(); await wait(800) }
find('button', 'Advanced')?.click(); await wait(1500)
if (!document.querySelector('.sb-bar')) find('button', 'Storyboard')?.click()
await wait(3500)
return { scenes: window.__mmPreview?.project?.arrangement?.scenes?.length, media: window.__mmPreview?.project?.media?.length, tiles: document.querySelectorAll('.sb-tile').length, nav: !!document.querySelector('.sb-nav'), imgs: document.querySelectorAll('.sb-tile img').length }
