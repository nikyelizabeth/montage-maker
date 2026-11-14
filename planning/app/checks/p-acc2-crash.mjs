// check: oneoff owner=p-acc2-crash retire-after=never
// Usage: node planning/app/checks/p-acc2-crash.mjs <port>  — crashes the browser (main) process via CDP Browser.crash: no shutDown, no wipe helper.
const port = process.argv[2]
const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
const ws = new WebSocket(v.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
ws.send(JSON.stringify({ id: 1, method: 'Browser.crash' }))
setTimeout(() => { console.log('Browser.crash sent'); process.exit(0) }, 1500)
