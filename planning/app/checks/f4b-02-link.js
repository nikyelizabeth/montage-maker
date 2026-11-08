const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const link = 'http://127.0.0.1:9355/next'
const t = { tabId: 2, pageUrl: 'http://127.0.0.1:9355/', linkUrl: link, linkText: 'Link to the next page' }
const out = {}
out.newtab = await window.api.browser.do('testMenu', { id: 'link:newtab', ...t })
await wait(1500)
out.copy = await window.api.browser.do('testMenu', { id: 'link:copy', ...t })
out.clip = await navigator.clipboard.readText().catch((e) => 'ERR ' + e.message)
out.home = await window.api.browser.do('testMenu', { id: 'link:home', ...t })
out.bar = await window.api.browser.do('testMenu', { id: 'link:bm-bar', ...t, linkUrl: link + '?bar', linkText: 'Bar link' })
out.list = await window.api.browser.do('testMenu', { id: 'link:bm-list', ...t, linkUrl: link + '?list', linkText: 'List link' })
await wait(500)
const s = await window.api.browser.get()
out.tabs = s.state.tabs.map((x) => x.url)
out.homepage = s.data.prefs.homepage
out.bookmarks = s.data.bookmarks.map((b) => ({ t: b.title, u: b.url, bar: b.showOnBar }))
return out
