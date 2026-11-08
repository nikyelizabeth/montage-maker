// T40: click "Unlock…" in the Library sidebar, enter the folder password, confirm.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const un = [...document.querySelectorAll('button, a')].find((b) => b.innerText.trim().startsWith('Unlock'))
un?.click()
await wait(1000)
const pw = document.querySelector('input[type=password]')
out.pwField = !!pw
out.dlg = (document.querySelector('[role=dialog]')?.innerText ?? '').slice(0, 300)
if (pw) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  setter.call(pw, 'LibPass-1')
  pw.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
  const ok = [...document.querySelectorAll('[role=dialog] button')].find((b) => /^(Unlock|OK|Open)/.test(b.innerText.trim()))
  out.okBtn = ok?.innerText
  ok?.click()
  await wait(3500)
}
const f = [...document.querySelectorAll('button, div, span')].find((e) => e.children.length < 4 && /Secret folder/.test(e.innerText?.trim() ?? '') && e.innerText.trim().length < 24)
f?.click()
await wait(2000)
const snap = await window.api.library.snapshot()
const imgs = [...document.querySelectorAll('.card img')]
out.state = { lockedApi: snap.locked.length, imgs: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, dialog: !!document.querySelector('[role=dialog]') }
return out
