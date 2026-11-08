const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (label) => [...document.querySelectorAll('button,a,[role=tab]')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const out = {}
const inp = document.querySelector('input[placeholder="For example Sam"]')
if (inp) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500)
}
for (const l of ['Use the defaults', 'Apply', 'Advanced']) { const b = find(l); out[l] = !!b; if (b) { b.click(); await sleep(1500) } }
out.headers = [...document.querySelectorAll('h2')].map((x) => x.textContent.trim().replace(/\s+/g, ' '))
const lib = document.querySelector('.panel.library')
out.lib = lib ? JSON.stringify(lib.getBoundingClientRect()) : null
return out
