// AI-L3: opens the Assistant panel on a fresh instance (model not installed) and reports what it shows.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
// Dismiss first-run prompts if any.
for (const t of ['Skip', 'Not now', 'Maybe later', 'Close']) {
  const b = btn(t)
  if (b && !document.querySelector('[data-testid="assistant-btn"]')) { b.click(); await wait(400) }
}
await wait(800)
const a = document.querySelector('[data-testid="assistant-btn"]')
if (!a) return { assistantButton: false, buttons: [...document.querySelectorAll('button')].slice(0, 20).map((b) => b.textContent.trim()) }
a.click()
await wait(800)
const panel = document.querySelector('[data-testid="assistant-panel"]')
return {
  assistantButton: true,
  panel: !!panel,
  notInstalled: !!document.querySelector('[data-testid="assistant-not-installed"]'),
  downloadBtn: !!btn('Download assistant model'),
  modes: [...document.querySelectorAll('.assistant-modes button')].map((b) => `${b.textContent}${b.disabled ? '(off)' : ''}`),
  inputDisabled: document.querySelector('.assistant-input textarea')?.disabled ?? null
}
