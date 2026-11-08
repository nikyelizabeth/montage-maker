// L1a: open Storage and cache… -> "Assistant model…" and report what the dialog says (runtime/model are unpinned: "not available yet").
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
;[...document.querySelectorAll('a,button')].find((b) => /^Finish later$/.test(b.textContent.trim()))?.click()
let nameIn = null
for (let i = 0; i < 20 && !nameIn; i++) {
  await wait(300)
  nameIn = [...document.querySelectorAll('input')].find((i) => i.placeholder === 'For example Sam')
}
if (nameIn) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(nameIn, 'Test')
  nameIn.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(400)
  btn(/^Continue$/)?.click()
  await wait(800)
}
// A Library must exist for the Library section of the Storage dialog: import the small scene set (copy).
const out = {}
out.libCreate = await window.api.library.create().then((s) => !!s)
try { out.imp = await window.api.library.import(['C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\scenes'], 'copy', null, true, 'keep') } catch (e) { out.imp = 'ERR ' + e.message }
await wait(2000)
btn(/^Close$/)?.click()
btn(/^Library$/)?.click()
await wait(800)
btn(/^Settings/)?.click()
await wait(600)
btn(/^Storage and cache/)?.click()
await wait(1500)
btn(/^Assistant model/)?.click()
await wait(800)
const dlg = [...document.querySelectorAll('[role=dialog]')].find((d) => /Assistant model/.test(d.querySelector('h2')?.textContent ?? ''))
out.found = !!dlg
out.text = dlg?.innerText.replace(/\s+/g, ' ').slice(0, 600)
out.buttons = [...(dlg?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim())
return out
