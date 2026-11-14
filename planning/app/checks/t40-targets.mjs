// check: oneoff owner=t40-targets retire-after=never
// Usage: node planning/app/checks/t40-targets.mjs <port> — lists all DevTools targets of a test instance.
const t = await (await fetch(`http://127.0.0.1:${process.argv[2]}/json`)).json()
for (const x of t) console.log(x.type, '|', x.title, '|', x.url.slice(0, 90), '|', x.id)
