const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = (t, scope = document) => { const b = [...scope.querySelectorAll('button,a,[role=menuitem],[role=button]')].find((x) => x.innerText.trim().startsWith(t) && !x.disabled); if (b) b.click(); return !!b }
const out = {}
out.defaults = click('Use the defaults')
await sleep(1500)
out.menu = click('Project')
await sleep(500)
out.items = [...document.querySelectorAll('button,[role=menuitem]')].map((x) => x.innerText.trim()).filter((t) => /demo|sample|open|new/i.test(t)).slice(0, 12)
return out
