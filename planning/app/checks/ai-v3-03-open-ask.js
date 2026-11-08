// AI-V3: open the Assistant panel (Ask mode) on the current project and send a question; the answer is polled by ai-v3-04-poll.js.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const scenes = window.__mmPreview?.project?.arrangement?.scenes?.length
if (!document.querySelector('[data-testid="assistant-panel"]')) {
  document.querySelector('[data-testid="assistant-btn"]')?.click()
  await wait(1200)
}
const ta = document.querySelector('.assistant-input textarea')
if (!ta) return { pass: false, why: 'no assistant textarea', scenes }
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'How many scenes does this project have, and how long is scene 1?')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
await wait(1500)
return { scenes, thinking: !!document.querySelector('[data-testid="assistant-thinking"]'), placeholder: ta.placeholder }
