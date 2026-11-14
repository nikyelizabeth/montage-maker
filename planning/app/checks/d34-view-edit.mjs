// check: oneoff owner=d34-view-edit retire-after=never
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
async function conn(p){const ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let i=0;const pend=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);pend.get(m.id)?.(m)};return async(expr)=>new Promise(res=>{const k=++i;pend.set(k,res);ws.send(JSON.stringify({id:k,method:'Runtime.evaluate',params:{expression:expr,awaitPromise:true,returnByValue:true}}))}).then(m=>m.result?.result?.value)}
const view=await conn(t.find(x=>x.url.includes('view=timeline')))
const ed=await conn(t.find(x=>!x.url.includes('view=')&&!x.url.includes('text-worker')&&x.type==='page'))
const undoBtn=`[...document.querySelectorAll("button")].find(b=>/^Undo/.test(b.getAttribute("aria-label")||b.textContent.trim()))`
console.log('editor undo before', await ed(`(${undoBtn})?.disabled`))
//, await view(`[...new Set([...document.querySelectorAll('[class*=clip]')].map(e=>e.className.toString()))].slice(0,8)`))
const r = await view(`(async()=>{const a=document.querySelector("[role=application]"); a.focus(); a.dispatchEvent(new KeyboardEvent("keydown",{key:"a",ctrlKey:true,bubbles:true})); await new Promise(r=>setTimeout(r,300)); const rm=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Remove"); const was=rm&&!rm.disabled; if(was) rm.click(); await new Promise(r=>setTimeout(r,1500)); return {was, undoLabel:[...document.querySelectorAll("button")].find(b=>/^Undo/.test(b.textContent.trim()))?.title}})()`)
console.log('view', JSON.stringify(r))
console.log('editor undo after', await ed(`(${undoBtn})?.disabled`), await ed(`(${undoBtn})?.title`))
process.exit(0)
