// BX: Esc closes the dialog and the page comes back (no leftover "page is hidden" state); Cancel too.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const out = {}
document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(800)
out.afterEsc = { backdrop: !!document.querySelector('.modal-backdrop'), hiddenMsg: !!document.querySelector('.browser-start') }
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' })
await wait(800)
out.reopened = !!document.querySelector('.modal-backdrop')
btn('Cancel')?.click()
await wait(800)
out.afterCancel = { backdrop: !!document.querySelector('.modal-backdrop'), hiddenMsg: !!document.querySelector('.browser-start') }
return out
