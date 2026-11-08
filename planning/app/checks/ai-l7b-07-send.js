// Types a question and presses Send with "Ask online" on. The native consent dialog (main process) opens; returns at once.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ta = document.querySelector('textarea[aria-label="Question for the assistant"]')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'How long is scene 1?')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(200)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send').click()
await wait(500)
return { thinking: !!document.querySelector('[data-testid=assistant-thinking]'), buttons: [...document.querySelectorAll('.assistant-input button')].map((b) => b.textContent.trim()) }
