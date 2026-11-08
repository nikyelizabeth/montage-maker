// AI-ONECHAT: wait for a pending answer, then report the chat on screen.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 40; i++) {
  if (!document.querySelector('[data-testid="assistant-thinking"]')) break
  await wait(1500)
}
return {
  thinking: !!document.querySelector('[data-testid="assistant-thinking"]'),
  title: document.querySelector('[data-testid="assistant-chat-title"]')?.innerText,
  messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 300)),
  cards: [...document.querySelectorAll('[data-testid="assistant-change"], [data-testid="assistant-change-stored"]')].map((c) => ({ status: c.dataset.status, text: c.innerText.replace(/\s+/g, ' ').slice(0, 250) })),
  scenes: window.__mmPreview.project.arrangement.scenes.map((s) => `${s.id} ${s.duration.toFixed(2)}`)
}
