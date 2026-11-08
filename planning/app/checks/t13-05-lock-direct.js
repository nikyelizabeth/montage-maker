// §23 lock while the in-place editor has focus (run after t13-04, project lock.montage.json open and
// unlocked). The lock comes from main (as an automatic lock does: no click, so no blur that would keep
// the words). Expected: editor gone at once, nothing typed reaches the project or its autosave.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t13\\lock.montage.json'
const PW = 't13-pass-word'
const btn = (t, root = document) => [...root.querySelectorAll('button, [role="menuitem"]')].find((b) => b.textContent.trim().startsWith(t))
const setVal = (el, v) => {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
const proj = () => window.__mmPreview?.project
const out = {}
const r = await window.api.openRecent(FILE)
const id = r?.protection?.id ?? r?.record?.id ?? r?.lockedProject?.id
out.idFound = !!id
if (!id) return { pass: false, why: 'no protection id', keys: Object.keys(r ?? {}) }
const t = proj().arrangement.texts.at(-1)
out.wordsBefore = t.blocks[0].text
window.__mmPreview.pause()
window.__mmPreview.seek(1)
await wait(400)
const sec = [...document.querySelectorAll('[data-section="text"]')].at(-1)
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await wait(300)
sec.querySelector('.layer-list li')?.click()
await wait(300)
const root = document.querySelector('.layer-handles')
root.focus()
root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
await wait(400)
const area = document.querySelector('textarea.text-inplace')
out.editorOpen = !!area && document.activeElement === area
setVal(area, 'SECOND-SECRET')
await wait(200)
await window.api.project.lock(id)
for (let i = 0; i < 30 && !document.querySelector('.project-locked'); i++) await wait(200)
await wait(300)
out.afterLock = {
  lockedPanel: !!document.querySelector('.project-locked'),
  editor: !!document.querySelector('textarea.text-inplace'),
  secretInPage: document.body.innerText.includes('SECOND-SECRET'),
  texts: (proj()?.arrangement.texts ?? []).length
}
btn('Unlock', document.querySelector('.project-locked'))?.click()
await wait(500)
const pw = document.querySelector('.modal input[type="password"]')
if (pw) {
  setVal(pw, PW)
  ;(pw.form ? pw.form.requestSubmit() : btn('Unlock', document.querySelector('.modal'))?.click())
}
await wait(2500)
const back = (proj()?.arrangement.texts ?? []).find((x) => x.id === t.id)
out.afterUnlock = { unlocked: !document.querySelector('.project-locked'), words: back?.blocks[0].text ?? null }
out.pass = out.editorOpen && out.afterLock.lockedPanel && !out.afterLock.editor && !out.afterLock.secretInPage && out.afterLock.texts === 0 && out.afterUnlock.unlocked && out.afterUnlock.words === out.wordsBefore
return out
