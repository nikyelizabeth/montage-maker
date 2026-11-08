const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const s = await window.api.browser.get(); const id=s.state.tabs[0].id

const s2 = await window.api.browser.get()
await window.api.browser.do('mediaScan', { id }); await sleep(2500)
return { tab: JSON.stringify(s2.state.tabs[0]).slice(0,300), list: (await window.api.browser.do('mediaList', { id })).items.map(m=>m.url) }
