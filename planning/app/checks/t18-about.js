const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
const byText = (sel, t) => [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').trim().startsWith(t))
const settings = byText('button', 'Settings')
if (!settings) return { error: 'no Settings button' }
click(settings)
await sleep(300)
const item = [...document.querySelectorAll('[role=menuitem], button')].find((e) => (e.textContent || '').includes('About and updates'))
if (!item) return { error: 'no menu item' }
click(item)
await sleep(600)
const dlg = document.querySelector('.updates-dialog')
if (!dlg) return { error: 'no dialog' }
const text = dlg.innerText
return {
  hasIntegrityText: /sha512/.test(text) && /HTTPS/.test(text),
  mentionsWaitRules: /unsaved changes/.test(text),
  noDownloadButtonWhenIdle: !byText('.updates-dialog button', 'Download update'),
  noRestartButtonWhenIdle: !byText('.updates-dialog button', 'Restart to install'),
  buttons: [...dlg.querySelectorAll('button')].map((b) => b.textContent.trim())
}
