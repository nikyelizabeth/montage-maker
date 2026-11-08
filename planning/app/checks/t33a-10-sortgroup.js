const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lib = document.querySelector('.panel.library')
const sels = [...lib.querySelectorAll('select')]
const sortSel = sels.find((s) => [...s.options].some((o) => /project order/i.test(o.text)))
const groupSel = sels.find((s) => [...s.options].some((o) => /No grouping/i.test(o.text)))
const out = { sortOptions: [...sortSel.options].map((o) => o.value + '=' + o.text), groupOptions: [...groupSel.options].map((o) => o.value + '=' + o.text) }
const setSel = async (s, v) => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await sleep(700) }
const names = () => [...lib.querySelectorAll('.card')].map((c) => (c.querySelector('.name,.title,[class*=name]')?.textContent || c.textContent).trim().split(/\s/)[0]).slice(0, 8)
out.sorts = {}
for (const o of sortSel.options) { const t0 = performance.now(); await setSel(sortSel, o.value); out.sorts[o.text] = { first: names(), ms: Math.round(performance.now() - t0 - 700) } }
await setSel(sortSel, sortSel.options[0].value)
out.groups = {}
for (const o of groupSel.options) {
  await setSel(groupSel, o.value)
  const heads = [...lib.querySelectorAll('.group-header,[class*=group] > header,[class*=group-head],summary')].map((h) => h.textContent.trim().replace(/\s+/g, ' ')).slice(0, 12)
  out.groups[o.text] = { heads, cards: lib.querySelectorAll('.card').length }
}
await setSel(groupSel, groupSel.options[0].value)
return out
