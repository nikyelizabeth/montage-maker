const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lib = document.querySelector('.panel.library')
const sels = [...lib.querySelectorAll('select')]
const sortSel = sels.find((s) => [...s.options].some((o) => /project order/i.test(o.text)))
const groupSel = sels.find((s) => [...s.options].some((o) => /No grouping/i.test(o.text)))
const setSel = async (s, v) => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await sleep(700) }
const card = lib.querySelector('.card')
let sc = card.parentElement
while (sc && sc !== lib && !(sc.scrollHeight > sc.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
const out = { scroller: sc ? sc.className : null, sh: sc && sc.scrollHeight, ch: sc && sc.clientHeight }
const headSel = '.group-header,[class*=group-head],[class*=group] > header,summary'
const collect = async () => {
  const seen = []
  sc.scrollTop = 0
  await sleep(300)
  for (let i = 0; i < 60; i++) {
    for (const h of lib.querySelectorAll('button,div,span')) { const t = h.textContent.trim().replace(/\s+/g, ' '); if (/^[▾▸] .+ \d+$/.test(t) && h.children.length <= 3 && !seen.includes(t)) seen.push(t) }
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2) break
    sc.scrollTop += sc.clientHeight * 0.8
    await sleep(200)
  }
  return seen
}
out.groups = {}
for (const v of ['panel', 'scene', 'assignment', 'type']) { await setSel(groupSel, v); out.groups[v] = await collect() }
// duration + size order against real data
const p = window.__mmPreview.project
await setSel(groupSel, 'none')
out.dur = p.media.map((m) => m.name + ':' + m.naturalDuration + ':' + m.size).slice(0, 26)
return out
