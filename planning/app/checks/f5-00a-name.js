// F5b: answer the "What should we call you?" prompt of a fresh data folder, put the test project into recent, reload.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 40 && !document.querySelector('.setup-wizard, .name-prompt'); i++) await wait(250)
;[...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')?.click()
await wait(800)
const input = document.querySelector('.name-prompt input')
if (input) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('.name-prompt button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-6.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
setTimeout(() => location.reload(), 200)
return { named: !!input }
