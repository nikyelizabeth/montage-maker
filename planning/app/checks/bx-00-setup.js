// BX: get past first-run, open the Browser view, load the test page from f4b-server (127.0.0.1:9355).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = []
for (let i = 0; i < 14 && document.querySelector('.modal'); i++) {
  const inp = document.querySelector('.modal input[type="text"], .modal input:not([type])')
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'BX Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300) }
  const bs = [...document.querySelectorAll('.modal button')]
  const pick = bs.find((b) => /^(Finish later|Finish|Done|Start|Get started)/i.test(b.textContent.trim()) && !b.disabled) ?? bs.find((b) => /^(Next|Continue|Skip)/i.test(b.textContent.trim()) && !b.disabled)
  if (!pick) break
  log.push(pick.textContent.trim()); pick.click(); await wait(600)
}
const tabBtn = [...document.querySelectorAll('button')].find((b) => /^Browser$/.test(b.textContent.trim()))
tabBtn?.click()
await wait(1200)
const s = await window.api.browser.get()
const id = s.state.active
const r = await window.api.browser.do('go', { id, text: 'http://127.0.0.1:9355/' })
await wait(2500)
const s2 = await window.api.browser.get()
return { log, modalLeft: !!document.querySelector('.modal'), tabBtn: !!tabBtn, go: r, tabs: s2.state.tabs.map((t) => ({ id: t.id, url: t.url, title: t.title, err: t.error })), notice: s2.data.prefs.extractNotice }
