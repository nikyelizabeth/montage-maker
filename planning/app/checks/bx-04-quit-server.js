// BX: stop the test server by loading its /quit address in the Browser tab.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const s = await window.api.browser.get()
await window.api.browser.do('go', { id: s.state.active, text: 'http://127.0.0.1:9355/quit' })
await wait(1500)
return 'asked'
