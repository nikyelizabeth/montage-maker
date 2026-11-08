const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Export'); 
b.click(); await sleep(2500)
return {dis:b.disabled, dlg:[...document.querySelectorAll('.modal,[role=dialog]')].map(d=>({t:d.innerText.slice(0,500), b:[...d.querySelectorAll('button')].map(x=>x.textContent.trim()+(x.disabled?'(d)':''))}))}
