// AI-SUG: answer the "What should we call you?" dialog, then reload so settings (recent files) are fresh.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.body.click()
const input = document.querySelector('[role=dialog] input, .modal input')
if (input) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
const settings = await window.api.getSettings()
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-6.montage.json'
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE] } })
location.reload()
return { hadInput: !!input }
