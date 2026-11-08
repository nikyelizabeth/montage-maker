const out = {}
out.unlock = await window.api.security.unlock('primary', '2468').then((r) => r.ok)
await new Promise((r) => setTimeout(r, 1500))
out.wrong = await window.api.profiles.deleteSelf('0000')
out.del = await window.api.profiles.deleteSelf('2468')
return out
