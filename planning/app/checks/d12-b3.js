const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Browser')?.click(); await sleep(2500)
const s = await window.api.browser.get(); const id=s.state.tabs[0].id
await window.api.browser.do('mediaOpen', { open: true })
await window.api.browser.do('mediaScan', { id }); await sleep(2000)
const s2 = await window.api.browser.get()
return { tab: JSON.stringify(s2.state.tabs[0]).slice(0,260), list: (await window.api.browser.do('mediaList', { id })).items.map(m=>m.url) }
