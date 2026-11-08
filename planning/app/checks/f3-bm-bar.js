// F3: bookmarks bar. Adds three bar bookmarks and one list-only bookmark, then reports what the bar shows.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tabBtn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Browser')
if (tabBtn) tabBtn.click()
await sleep(1500)
const api = window.api.browser
const add = (title, url, showOnBar) => api.do('bookmarkAdd', { title, url, showOnBar })
await add('Example', 'https://example.com/', true)
await add('Wikipedia', 'https://en.wikipedia.org/', true)
await add('Mozilla docs', 'https://developer.mozilla.org/', true)
await add('List only', 'https://example.org/', false)
await sleep(800)
const chips = [...document.querySelectorAll('.browser-bookmarks .bm-row .bm-chip')].map((c) => c.textContent.trim())
const snap = await api.get()
return { chips, flags: snap.data && snap.data.bookmarks.map((b) => [b.title, b.showOnBar]), barPresent: !!document.querySelector('.browser-bookmarks') }
