const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const inp = document.querySelector('.modal input')
if (inp) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(200) }
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click(); await wait(800)
const FILE = 'C:/Users/nickh/AppData/Local/Temp/mm-d9f/proj-auto.montage.json'
{ const st = await window.api.getSettings(); await window.api.setSettings({ ...st, ui: { ...st.ui, recent: [FILE, ...st.ui.recent.filter((f) => f !== FILE)] } }) }
const op = await window.api.openRecent(FILE); await wait(2500)
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))?.click(); await wait(1500)
const sb = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Storyboard')
if (!document.querySelector('.sb-bar')) sb?.click()
await wait(3000)
return { op: op?.error ?? 'ok', scenes: window.__mmPreview?.project?.arrangement?.scenes?.length, tiles: document.querySelectorAll('.sb-tile').length, nav: !!document.querySelector('.sb-nav'), imgs: document.querySelectorAll('.sb-tile img').length }
