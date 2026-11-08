// T40: lock all protected areas, then unlock the folder through the UI with its password.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
await window.api.library.protectLockAll()
await wait(1200)
const f = () => [...document.querySelectorAll('button, div, span')].find((e) => e.children.length < 4 && /Secret folder|Protected folder/.test(e.innerText?.trim() ?? '') && e.innerText.trim().length < 24)
f()?.click()
await wait(1200)
out.dlg1 = (document.querySelector('[role=dialog]')?.innerText ?? document.body.innerText.slice(0, 400)).slice(0, 400)
const pw = document.querySelector('[role=dialog] input[type=password], input[type=password]')
out.pwField = !!pw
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
const snap = await window.api.library.snapshot()
const imgs = [...document.querySelectorAll('.card img')]
out.state = { lockedApi: snap.locked.length, imgs: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, dialog: !!document.querySelector('[role=dialog]') }
return out
