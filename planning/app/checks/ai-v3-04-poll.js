// AI-V3: wait up to 60 s for the assistant to stop thinking, then report the messages and change cards.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 30 && document.querySelector('[data-testid="assistant-thinking"]'); i++) await wait(2000)
return {
  thinking: !!document.querySelector('[data-testid="assistant-thinking"]'),
  messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 400)),
  cards: [...document.querySelectorAll('[data-testid="assistant-change"]')].map((c) => ({ status: c.dataset.status, text: c.innerText.replace(/\s+/g, ' ').slice(0, 300) }))
}
