const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const inp=document.querySelector('.modal input'); 
if(!inp) return 'no input'
const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(inp,'Tester'); inp.dispatchEvent(new Event('input',{bubbles:true})); await sleep(300)
;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Continue')?.click(); await sleep(1500)
return document.body.innerText.slice(0,300)
