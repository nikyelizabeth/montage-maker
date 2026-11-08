// First-run wizard: type a name, "Use the defaults", then reload so the Home page shows.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const set = (el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const input = document.querySelector('input[aria-label="Your name"]')
if (input) set(input, 'Owner')
await sleep(300)
const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Use the defaults')
btn?.click()
await sleep(1500)
const done = [...document.querySelectorAll('button')].find((b) => /^(Apply|Done|Close|Finish)/.test(b.innerText.trim()))
done?.click()
await sleep(800)
return { clickedDefaults: !!btn, dialogs: document.querySelectorAll('.modal').length, text: document.querySelector('.modal')?.innerText.slice(0, 200) ?? null }
