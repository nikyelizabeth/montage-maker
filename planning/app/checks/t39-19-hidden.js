const out = {}
out.unlock = await window.api.security.unlock('primary', '4821').then((r) => r.ok)
await new Promise((r) => setTimeout(r, 1500))
out.hiddenWrongAuth = await window.api.profiles.createHidden({ displayName: 'Ghost', username: 'ghost', password: 'ghost-pw-1' }, '0000')
out.hidden = await window.api.profiles.createHidden({ displayName: 'Ghost', username: 'ghost', password: 'ghost-pw-1' }, '4821')
const list = await window.api.profiles.list()
out.managerRows = list.rows.map((r) => r.displayName)
return out
