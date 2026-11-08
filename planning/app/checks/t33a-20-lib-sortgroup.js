const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sels = [...document.querySelectorAll('select')]
const sortSel = sels.find((s) => /sorted by/.test(s.title))
const groupSel = sels.find((s) => /headed groups/.test(s.title))
const setSel = async (s, v) => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await sleep(800) }
const out = { sorts: {}, groups: {} }
const names = () => [...document.querySelectorAll('.card,[class*=asset-card],[class*=lib-card],tr')].map((c) => (c.textContent.match(/photo\d+[^\s]*png/) || [''])[0]).filter(Boolean).slice(0, 10)
const heads = () => [...document.querySelectorAll('[class*=group-head],[class*=group-header],.media-group-head,.lib-group-head')].map((h) => h.textContent.trim().replace(/\s+/g, ' '))
const errs = []
window.addEventListener('error', (e) => errs.push(e.message))
for (const o of sortSel.options) { await setSel(sortSel, o.value); out.sorts[o.value] = names().join(',') }
await setSel(sortSel, 'name')
for (const o of groupSel.options) { await setSel(groupSel, o.value); out.groups[o.value] = { heads: heads(), n: names().length } }
await setSel(groupSel, 'type')
out.errs = errs
out.sample = document.body.innerText.replace(/\n+/g, ' | ').slice(300, 1400)
return out
