// check: oneoff owner=ai-guided-targets retire-after=never
// Lists the DevTools targets of the test instance (which windows/views exist).
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
for (const x of t) console.log(x.type, x.title, x.url.slice(0, 110))
