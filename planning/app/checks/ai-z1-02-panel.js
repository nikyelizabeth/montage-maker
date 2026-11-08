// AI-Z1: finish first-run setup with defaults, open the Assistant panel (model not installed) and report what it shows.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Use the defaults')?.click()
await wait(1500)
;[...document.querySelectorAll('button')].find((b) => /^(Apply|Done|Close|Finish)/.test(b.textContent.trim()))?.click()
await wait(800)
document.querySelector('[data-testid="assistant-btn"]')?.click()
await wait(1500)
const panel = document.querySelector('[data-testid="assistant-panel"]')
return { panel: !!panel, text: panel ? panel.innerText.slice(0, 500) : document.body.innerText.slice(0, 300) }
