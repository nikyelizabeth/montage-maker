// BX: Extract & Convert through the dialog into the Library. Edit CASE below (srcUrl, mediaType, format, optional name).
const CASE = { srcUrl: 'http://127.0.0.1:9355/photo.png', mediaType: 'image', format: 'png', name: 'bx-photo-png' }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const setSel = (el, v) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })) }
const setInp = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const tabBtn = btn('Browser'); tabBtn?.click(); await wait(800)
const s = await window.api.browser.get()
await window.api.browser.do('go', { id: s.state.active, text: 'http://127.0.0.1:9355/' }); await wait(2000)
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: CASE.srcUrl, mediaType: CASE.mediaType })
await wait(1000)
const out = { formats: [...document.querySelectorAll('select[aria-label="Format"] option')].map((o) => o.value) }
out.rememberedFormat = document.querySelector('select[aria-label="Format"]').value
setSel(document.querySelector('select[aria-label="Format"]'), CASE.format); await wait(300)
const lab = (re) => [...document.querySelectorAll('.modal label')].find((l) => re.test(l.textContent))
const dl = lab(/Save normal files/)?.querySelector('input'); if (dl?.checked) dl.click(); await wait(200)
const li = lab(/Add to the Library/)?.querySelector('input'); if (li && !li.checked) li.click(); await wait(300)
if (CASE.name) setInp(document.querySelector('input[aria-label="File name"]'), CASE.name)
await wait(300)
out.dialog = document.querySelector('.modal')?.innerText.replace(/\s+/g, ' ').slice(0, 500)
btn('Start')?.click()
await wait(1500)
out.afterStart = { backdrop: !!document.querySelector('.modal-backdrop'), err: document.querySelector('.modal [role="alert"]')?.textContent ?? null }
return out
