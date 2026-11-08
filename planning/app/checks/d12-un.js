const r=await window.api.security.unlock('primary','24681357'); await new Promise(r=>setTimeout(r,2500)); return [r, document.body.innerText.slice(0,100)]
