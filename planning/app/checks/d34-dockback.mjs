// check: oneoff owner=d34-dockback retire-after=never
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
const p = t.find(x=>x.url.includes('view=timeline')); const ws=new WebSocket(p.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r)
ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Dock back").click()'}}))
setTimeout(()=>process.exit(0),500)
