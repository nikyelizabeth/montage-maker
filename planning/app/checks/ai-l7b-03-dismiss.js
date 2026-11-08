// Dismisses the first-run setup wizard (Finish later), then reports the online assistant section again.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const fl = [...document.querySelectorAll('button,a')].find((b) => /Finish later/.test(b.textContent))
fl?.click()
await wait(500)
const sec = document.querySelector('[data-testid=online-assistant-settings]')
sec?.scrollIntoView({ block: 'center' })
await wait(200)
return { dismissed: !!fl, wizardGone: !document.body.textContent.includes('Set up Montage Maker'), found: !!sec }
