const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lib = document.querySelector('.panel.library')
const sels = [...lib.querySelectorAll('select')]
const groupSel = sels.find((s) => [...s.options].some((o) => /No grouping/i.test(o.text)))
const sortSel = sels.find((s) => [...s.options].some((o) => /project order/i.test(o.text)))
const setSel = async (s, v) => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await sleep(700) }
const heads = () => [...lib.querySelectorAll('.media-group-head')].map((h) => h.textContent.trim().replace(/\s+/g, ' '))
const sc = lib.querySelector('.vgrid')
const out = {}
await setSel(groupSel, 'type')
sc.scrollTop = 0; await sleep(400)
out.sh0 = sc.scrollHeight
lib.querySelector('.media-group-head').click(); await sleep(600)
out.afterCollapse = { sh: sc.scrollHeight, heads: heads() }
const search = lib.querySelector('input[placeholder^="Search"]')
const sv = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
sv.call(search, 'clip0'); search.dispatchEvent(new Event('input', { bubbles: true })); await sleep(900)
out.searchWhileCollapsed = { heads: heads(), sh: sc.scrollHeight, val: search.value, group: groupSel.value }
await setSel(sortSel, 'size')
out.afterSort = { val: search.value, group: groupSel.value, heads: heads() }
lib.querySelector('.media-group-head').click(); await sleep(600)
out.expanded = { heads: heads(), sh: sc.scrollHeight }
sv.call(search, ''); search.dispatchEvent(new Event('input', { bubbles: true })); await sleep(600)
out.cleared = { heads: heads(), sh: sc.scrollHeight }
await setSel(sortSel, 'added'); await setSel(groupSel, 'none')
return out
