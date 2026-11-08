// F3: right-click a bar bookmark (menu items), then Move to bookmarks list only.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const later = [...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')
if (later) { later.click(); await sleep(800) }
const chip = [...document.querySelectorAll('.browser-bookmarks .bm-row .bm-chip')].find((c) => c.textContent.includes('Wikipedia'))
const r = chip.getBoundingClientRect()
chip.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 10, clientY: r.bottom - 4, button: 2 }))
await sleep(500)
const items = [...document.querySelectorAll('.context-menu [role="menuitem"]')].map((b) => b.textContent.trim())
window.__f3items = items
return { items }
