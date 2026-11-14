// check: oneoff owner=u2-targets retire-after=never
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
console.log(JSON.stringify(t.map((x) => ({ type: x.type, title: x.title, url: x.url.slice(0, 120) })), null, 1))
