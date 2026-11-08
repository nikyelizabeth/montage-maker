const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const s = await window.api.getSettings()
await window.api.setSettings({ ...s, folders: { ...(s.folders ?? {}), extract: 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\f4b-dl' } })
const out = {}
out.notice = await window.api.browser.do('prefs', { prefs: { extractNotice: true } })
const page = 'http://127.0.0.1:9355/'
const t = { tabId: 2, pageUrl: page }
out.still = await window.api.browser.do('testMenu', { id: 'media:download', ...t, srcUrl: page + 'still.gif', mediaType: 'image' })
await wait(500)
out.anim = await window.api.browser.do('testMenu', { id: 'media:download', ...t, srcUrl: page + 'animated.gif', mediaType: 'image' })
await wait(500)
out.video = await window.api.browser.do('testMenu', { id: 'media:download', ...t, srcUrl: page + 'clip.mp4', mediaType: 'video' })
await wait(6000)
out.msg = document.body.innerText.replace(/\s+/g, ' ').slice(0, 300)
return out
