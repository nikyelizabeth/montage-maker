const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Browser')?.click()
await wait(1000)
const page = 'http://127.0.0.1:9355/'
const out = []
for (const [f, type] of [['still.gif', 'image'], ['animated.gif', 'image'], ['clip.mp4', 'video']]) {
  const r = await window.api.browser.do('testMenu', { id: 'media:library', tabId: 2, pageUrl: page, srcUrl: page + f, mediaType: type })
  await wait(1200)
  const dlg = document.body.innerText.replace(/\s+/g, ' ')
  const start = find('Start')
  out.push({ f, r, hasStart: !!start, dialogText: dlg.slice(dlg.indexOf('Download to Library'), dlg.indexOf('Download to Library') + 320) })
  start?.click()
  await wait(3000)
}
return out
