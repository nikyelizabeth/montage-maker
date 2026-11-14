// check: oneoff owner=f5-targets retire-after=never
// Lists the DevTools page targets of the test instance (port 9333).
const targets = await (await fetch('http://127.0.0.1:9333/json')).json()
for (const t of targets) console.log(t.type, t.title, t.url.slice(0, 120))
