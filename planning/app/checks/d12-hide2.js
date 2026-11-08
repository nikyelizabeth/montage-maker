const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const o={}
;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Montage')?.click(); await sleep(600)
;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Export')?.click(); await sleep(2000)
const d=document.querySelector('.modal,[role=dialog]'); const go=[...d.querySelectorAll('button')].filter(b=>/^(Export|Render|Start|Add)/.test(b.textContent.trim())&&!b.disabled).pop(); go.click()
await sleep(1500)
o.hide = await window.api.background.hide(false); await sleep(1500)
o.state = await window.api.background.state()
return o
