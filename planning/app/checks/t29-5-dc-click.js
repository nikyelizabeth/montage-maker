// Click "Dock back" or the pop-out button and return at once (the window re-renders).
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Dock back')
const p = document.querySelector('[aria-label="Show Timeline in its own window"]')
;(b ?? p)?.click()
return { clicked: b ? 'dock' : p ? 'pop' : 'none' }
