const t = document.body.innerText.slice(0, 600)
const api = Object.keys(window.api || {})
return { title: document.title, text: t, api: api.length, channel: await window.api.updates.get().then(v=>({v:v.version,b:v.build,p:v.packaged,c:v.channel})) }
