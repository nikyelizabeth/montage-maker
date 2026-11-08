const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const o={}
;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Montage')?.click(); await sleep(800)
;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Advanced')?.click(); await sleep(800)
o.t = await window.api.workspace.popOut('timeline'); o.m = await window.api.workspace.popOut('mixer'); await sleep(3000)
o.state = await window.api.workspace.state()
return o
