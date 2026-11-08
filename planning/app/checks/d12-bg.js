const o={}
o.state = await window.api.background.state()
const ws = await window.api.workspace.state(); o.ws = JSON.stringify(ws).slice(0,300)
const b = await window.api.browser.get(); o.tabs = b.state.tabs.length
return o
