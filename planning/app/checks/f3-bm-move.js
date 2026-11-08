// F3: choose "Move to bookmarks list only" from the open bar menu; the bar loses that bookmark, the list keeps it.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const item = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((b) => b.textContent.trim() === 'Move to bookmarks list only')
item.click()
await sleep(700)
const chips = [...document.querySelectorAll('.browser-bookmarks .bm-row .bm-chip')].map((c) => c.textContent.trim())
const snap = await window.api.browser.get()
// Open the list to see the marker for bar bookmarks.
const bm = [...document.querySelectorAll('.browser-bar button')].find((b) => b.textContent.trim() === 'Bookmarks')
bm.click()
await sleep(500)
return { chips, flags: snap.data.bookmarks.map((b) => [b.title, b.showOnBar]), list: [...document.querySelectorAll('.browser-bm .link')].map((b) => b.textContent.trim()).filter(Boolean) }
