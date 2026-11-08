// AI-ONECHAT: in the same chat, ask for a change; a change card must appear (nothing applied yet).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ta = document.querySelector('.assistant-input textarea')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'Make scene 1 five seconds longer.')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 80; i++) {
  await wait(1500)
  if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
}
return {
  thinking: !!document.querySelector('[data-testid="assistant-thinking"]'),
  messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 250)),
  cards: [...document.querySelectorAll('[data-testid="assistant-change"]')].map((c) => ({ status: c.dataset.status, text: c.innerText.replace(/\s+/g, ' ').slice(0, 250) })),
  scenes: window.__mmPreview.project.arrangement.scenes.map((s) => `${s.id} ${s.duration.toFixed(2)}`)
}
