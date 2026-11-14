// check: oneoff owner=bx-21-targets retire-after=never
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
console.log(JSON.stringify(t.map((x) => ({ type: x.type, url: x.url.slice(0, 140), title: x.title })), null, 1))
process.exit(0)
