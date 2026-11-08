// BX2: the format sheet belongs to the Browser area; other workspaces stay usable and responsive while it is open.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
for (let i = 0; i < 14 && document.querySelector('.modal'); i++) {
  const inp = document.querySelector('.modal input[type="text"], .modal input:not([type])')
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'BX2 Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300) }
  const bs = [...document.querySelectorAll('.modal button')]
  const pick = bs.find((b) => /^(Finish later|Finish|Done|Start|Get started)/i.test(b.textContent.trim()) && !b.disabled) ?? bs.find((b) => /^(Next|Continue|Skip)/i.test(b.textContent.trim()) && !b.disabled)
  if (!pick) break
  pick.click(); await wait(600)
}
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Browser')?.click(); await wait(1200)
const s0 = await window.api.browser.get()
await window.api.browser.do('go', { id: s0.state.active, text: 'http://127.0.0.1:9355/' }); await wait(2500)
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' })
await wait(800)
if (find('I understand')) { find('I understand').click(); await wait(800) }
out.sheetOpen = !!document.querySelector('.browser-sheet [data-testid="media-dialog"]')
out.appWideBackdrop = !!document.querySelector('.modal-backdrop')
const names = ['Montage', 'Library', 'Timeline', 'Jobs']
out.switch = {}
for (const n of names) {
  const b = find(n)
  if (!b) { out.switch[n] = 'no button'; continue }
  const t0 = performance.now()
  b.click()
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  out.switch[n] = { ms: Math.round(performance.now() - t0), active: b.className.includes('active') || b.getAttribute('aria-selected') === 'true', sheetVisible: (() => { const s = document.querySelector('.browser-sheet'); return !!s && s.offsetParent !== null && s.getBoundingClientRect().width > 0 })() }
  await wait(300)
}
find('Browser')?.click(); await wait(600)
out.backInBrowser = !!document.querySelector('.browser-sheet')
return out
