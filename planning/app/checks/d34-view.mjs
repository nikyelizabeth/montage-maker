// check: oneoff owner=d34-view retire-after=never
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
console.log(t.map(x=>x.type+' '+x.url.slice(-40)).join('\n'))
const page = t.find(x=>x.url.includes('view=timeline'))
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r)
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id===1) console.log(JSON.stringify(m.result.result.value)); ws.close()}
ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'document.body.innerText.slice(0,200)',returnByValue:true}}))
