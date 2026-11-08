// AI-ONECHAT: after a restart, open the panel; the chat list must still hold the renamed chat; open it and read it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (id) => document.querySelector(`[data-testid="${id}"]`)
const out = { body: document.body.innerText.slice(0, 120).replace(/\s+/g, ' ') }
if (!q('assistant-panel')) {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Assistant')?.click()
  await wait(1500)
}
out.panel = !!q('assistant-panel')
q('assistant-chats-toggle')?.click()
await wait(800)
const items = () => [...document.querySelectorAll('[data-testid="assistant-chat-item"]')]
out.list = items().map((li) => li.innerText.replace(/\s+/g, ' '))
items()[0]?.querySelector('button.open')?.click()
await wait(1000)
out.messages = [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 150))
out.storedCards = [...document.querySelectorAll('[data-testid="assistant-change-stored"]')].map((c) => c.dataset.status)
out.files = null
return out
