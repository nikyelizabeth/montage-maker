document.querySelector('[aria-label="Show Timeline in its own window"]')?.click()
await new Promise(r => setTimeout(r, 2000))
return 'popped'
