// §23 lock: a copy of bg.montage.json (saved by the app to %TEMP%\mm-c\t13\lock.montage.json) is
// protected with a password; a title is added and its in-place editor opened in the preview with half-
// typed words; then Project → Lock project. Expected: the editor and the text leave the window at once,
// and after unlocking the title has its old words (what was typed was not saved anywhere).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const SRC = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\bg.montage.json'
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

// The copy, then open it through Project → recent.
const src = await window.api.openRecent(SRC)
if (!src?.project) return { pass: false, why: 'source open failed' }
const saved = await window.api.saveProject({ ...src.project, arrangement: { ...src.project.arrangement, texts: [] } }, { filePath: FILE })
out.saved = saved
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
btn('Project')?.click()
await wait(400)
let item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === FILE)
if (!item) {
  const sub = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => /recent/i.test(b.textContent))
  sub?.click()
  sub?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await wait(400)
  item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === FILE)
}
if (!item) return { pass: false, why: 'recent item not found', out }
item.click()
await wait(2000)
btn("Don't save")?.click()
await wait(1500)

// Protect it.
btn('Project')?.click()
await wait(400)
btn('Protect with password')?.click()
await wait(500)
const dlg = document.querySelector('[aria-labelledby="proj-protect-title"]')
if (!dlg) return { pass: false, why: 'no protect dialog', out }
const pws = dlg.querySelectorAll('input[type="password"]')
setVal(pws[0], PW)
setVal(pws[1], PW)
const rec = dlg.querySelector('input[type="checkbox"]')
if (rec.checked) rec.click()
await wait(200)
const und = [...dlg.querySelectorAll('input[type="checkbox"]')][1]
if (und && !und.checked) und.click()
await wait(200)
dlg.querySelector('button.primary').click()
await wait(2000)
btn('Close')?.click()
await wait(300)
out.protectedFile = (await window.api.getSettings()) && true

// A title through the Text panel, then its in-place editor with half-typed words.
const sec = [...document.querySelectorAll('[data-section="text"]')].at(-1)
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await wait(300)
window.__mmPreview.pause()
window.__mmPreview.seek(1)
await wait(400)
btn('Add title', sec).click()
await wait(600)
const t = proj().arrangement.texts.at(-1)
out.wordsBefore = t.blocks[0].text
const root = document.querySelector('.layer-handles')
root.focus()
root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
await wait(400)
const area = document.querySelector('textarea.text-inplace')
out.editorOpen = !!area
if (area) setVal(area, 'SECRET HALF-TYP')
await wait(200)

// Lock.
btn('Project')?.click()
await wait(400)
btn('Lock project')?.click()
for (let i = 0; i < 30 && !document.querySelector('.project-locked'); i++) await wait(200)
await wait(300)
out.afterLock = {
  lockedPanel: !!document.querySelector('.project-locked'),
  editor: !!document.querySelector('textarea.text-inplace'),
  preview: !!document.querySelector('.layer-handles'),
  secretInPage: document.body.innerText.includes('SECRET'),
  texts: (proj()?.arrangement.texts ?? []).length
}

// Unlock and look at the title's words.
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
out.pass =
  out.editorOpen && out.afterLock.lockedPanel && !out.afterLock.editor && !out.afterLock.preview && !out.afterLock.secretInPage && out.afterLock.texts === 0 &&
  out.afterUnlock.unlocked && out.afterUnlock.words === out.wordsBefore
return out
