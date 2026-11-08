const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const o={}
await window.api.security.lock(); await sleep(1500)
o.locked = (await window.api.security.get()).locked
o.bad = await window.api.security.unlock('primary','00000000')
o.good = await window.api.security.unlock('primary','24681357')
o.after = (await window.api.security.get()).locked
return o
