const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Remove duplicates'))
out.disabled = b ? b.disabled : null
if (b && !b.disabled) { b.click(); await sleep(3000) }
const d = document.querySelector('[role=dialog],.modal,.dialog')
out.dialog = d ? d.innerText.replace(/\n+/g, ' | ').slice(0, 2500) : null
out.buttons = d ? [...d.querySelectorAll('button')].map((x) => x.textContent.trim()) : []
out.inputs = d ? [...d.querySelectorAll('input,select')].map((x) => x.type + ':' + (x.checked ?? x.value) + ':' + (x.title || x.name || '')) : []
return out
