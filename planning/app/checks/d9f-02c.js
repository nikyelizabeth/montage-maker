const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim().startsWith(t))
find('button', 'Project')?.click(); await wait(400)
find('[role="menuitem"]', 'Open recent')?.click(); await wait(400)
find('[role="menuitem"]', 'proj-auto')?.click(); await wait(2500)
find('button', 'Discard and open')?.click(); await wait(2000)
if (!document.querySelector('.sb-bar')) find('button', 'Storyboard')?.click()
await wait(3500)
return { scenes: window.__mmPreview?.project?.arrangement?.scenes?.length, tiles: document.querySelectorAll('.sb-tile').length, nav: !!document.querySelector('.sb-nav'), imgs: document.querySelectorAll('.sb-tile img').length }
