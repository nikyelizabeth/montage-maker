// AI-ONECHAT: open the panel and send a question (one chat, no modes). Waits for the reply.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
if (!document.querySelector('[data-testid="assistant-panel"]')) {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Assistant')?.click()
  await wait(1500)
}
const modeButtons = document.querySelectorAll('.assistant-modes').length
const send = async (text) => {
  const ta = document.querySelector('.assistant-input textarea')
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, text)
  ta.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
  ;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
  for (let i = 0; i < 60; i++) {
    await wait(1500)
    if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
  }
}
if (!document.querySelector('.assistant-input textarea')) return { pass: false, why: 'no panel', body: document.body.innerText.slice(0, 200) }
const empty = document.querySelector('[data-testid="assistant-empty"]')?.innerText ?? null
await send('How long is scene 1?')
return {
  modeButtons,
  empty,
  messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 300)),
  cards: document.querySelectorAll('[data-testid="assistant-change"]').length,
  title: document.querySelector('[data-testid="assistant-chat-title"]')?.innerText
}
