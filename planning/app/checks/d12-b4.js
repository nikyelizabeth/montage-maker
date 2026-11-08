const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const o=[]
const s = await window.api.browser.get(); const id=s.state.tabs[0].id
for (const u of ['http://127.0.0.1:8099/','http://127.0.0.1:8124/clip.mp4','http://127.0.0.1:8123/']) {
 await window.api.browser.do('go', { id, text: u }); await sleep(4000)
 const t=(await window.api.browser.get()).state.tabs[0]; o.push([u,t.title,t.loading,t.error])
}
return o
