// check: oneoff owner=p-acc2-close-window retire-after=never
// Usage: node planning/app/checks/p-acc2-close-window.mjs <port>  — closes the app window via CDP Page.close (like the window X).
const port = process.argv[2]
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
ws.send(JSON.stringify({ id: 1, method: 'Page.close' }))
setTimeout(() => { console.log('Page.close sent'); process.exit(0) }, 1500)
