const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lib = document.querySelector('.panel.library')
const sels = [...lib.querySelectorAll('select')]
const groupSel = sels.find((s) => [...s.options].some((o) => /No grouping/i.test(o.text)))
const setSel = async (s, v) => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await sleep(700) }
const heads = () => [...lib.querySelectorAll('.media-group-head')].map((h) => h.textContent.trim().replace(/\s+/g, ' '))
const sc = lib.querySelector('.vgrid')
const out = {}
for (const v of ['assignment', 'panel', 'type']) {
  await setSel(groupSel, v)
  const seen = new Set()
  sc.scrollTop = 0; await sleep(300)
  for (let i = 0; i < 400; i++) {
    heads().forEach((h) => seen.add(h))
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2) break
    sc.scrollTop += sc.clientHeight * 0.9
    await sleep(15)
  }
  out[v] = [...seen]
}
await setSel(groupSel, 'none')
sc.scrollTop = 0
return out
