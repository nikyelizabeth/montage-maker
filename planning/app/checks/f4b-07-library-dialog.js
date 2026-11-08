const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Browser')?.click()
await wait(1000)
const page = 'http://127.0.0.1:9355/'
const r = await window.api.browser.do('testMenu', { id: 'media:library', tabId: 2, pageUrl: page, srcUrl: page + 'still.gif', mediaType: 'image' })
await wait(1200)
const dlg = document.querySelector('[role=dialog], .modal, .dialog')
return { r, dlg: dlg?.innerText.replace(/\s+/g, ' ').slice(0, 600), buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).slice(-12) }
