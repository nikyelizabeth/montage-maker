const o={}
o.set = await window.api.security.setPrimary('', 'pin', '24681357')
const g = await window.api.security.get(); o.mode = g.mode ?? g.lock?.mode ?? Object.keys(g).slice(0,12)
return o
