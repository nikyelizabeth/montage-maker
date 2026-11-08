// AI-ONECHAT: New chat, ask something short in it, open the chat list.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (id) => document.querySelector(`[data-testid="${id}"]`)
q('assistant-new-chat').click()
await wait(500)
const afterNew = { title: q('assistant-chat-title')?.innerText, messages: document.querySelectorAll('.assistant-msg').length }
const ta = document.querySelector('.assistant-input textarea')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'How many media items are in this project?')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 80; i++) {
  await wait(1500)
  if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
}
q('assistant-chats-toggle').click()
await wait(600)
return {
  afterNew,
  title: q('assistant-chat-title')?.innerText,
  messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 200)),
  list: [...document.querySelectorAll('[data-testid="assistant-chat-item"]')].map((li) => li.innerText.replace(/\s+/g, ' '))
}
