const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const d = document.querySelector('[role=dialog],.modal,.dialog')
const cancel = d && [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Cancel')
if (cancel) cancel.click()
await sleep(1500)
const lib = document.querySelector('.panel.library')
const sels = [...lib.querySelectorAll('select')]
const groupSel = sels.find((s) => [...s.options].some((o) => /No grouping/i.test(o.text)))
const sortSel = sels.find((s) => [...s.options].some((o) => /project order/i.test(o.text)))
const raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
const setSel = async (s, v) => { const t0 = performance.now(); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); await raf2(); await sleep(50); return Math.round(performance.now() - t0 - 50) }
const out = { dialogClosed: !!cancel, media: window.__mmPreview.project.media.length, header: [...document.querySelectorAll('h2')].map((x) => x.textContent.trim().replace(/\s+/g, ' ')).find((t) => t.startsWith('Media')) }
out.sortMs = {}
for (const o of sortSel.options) out.sortMs[o.value] = await setSel(sortSel, o.value)
await setSel(sortSel, 'added')
out.groupMs = {}
const heads = () => [...lib.querySelectorAll('.media-group-head')].map((h) => h.textContent.trim().replace(/\s+/g, ' '))
out.groupHeads = {}
const sc = lib.querySelector('.vgrid')
for (const o of groupSel.options) { out.groupMs[o.value] = await setSel(groupSel, o.value); sc.scrollTop = 0; await sleep(200); out.groupHeads[o.value] = heads() }
// scrolling at scale
await setSel(groupSel, 'none')
const t0 = performance.now()
const sh = sc.scrollHeight
for (let i = 0; i < 20; i++) { sc.scrollTop = (sh / 20) * i; await raf2() }
sc.scrollTop = sh
await raf2()
out.scroll = { sh, ms: Math.round(performance.now() - t0), cardsRendered: lib.querySelectorAll('.card').length, atEnd: sc.scrollTop + sc.clientHeight >= sh - 2 }
sc.scrollTop = 0
return out
