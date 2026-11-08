const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const o=[]
for (let i=0;i<8;i++){ o.push([document.body.innerText.match(/\d+ items ·[^\n]*|No media yet/)?.[0], [...document.querySelectorAll('.modal')].map(d=>d.innerText.slice(0,40))]); await sleep(1500) }
return o
