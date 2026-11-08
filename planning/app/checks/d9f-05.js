const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim().startsWith(t))
find('button', 'Finish later')?.click(); await wait(500)
const out = {}
// jump
const inp = document.querySelector('.sb-jump')
const set = (v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })) }
set('scene 2'); inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600)
out.afterJump = window.__mmPreview?.getState?.().time ?? null
out.selected = [...document.querySelectorAll('.sb-tile.on')].length
// clips browser
find('.sb-bar button', 'Clips')?.click(); await wait(800)
out.clipCards = document.querySelectorAll('.sb-clip').length
// visual timeline L
const sel = document.querySelector('.tl-toolbar select'); 
if (sel) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, [...sel.options].find((o) => o.textContent.includes('Thumbnails L')).value); sel.dispatchEvent(new Event('change', { bubbles: true })) }
await wait(6000)
out.strips = await window.api.thumbnail ? 'api' : 'n/a'
return out
