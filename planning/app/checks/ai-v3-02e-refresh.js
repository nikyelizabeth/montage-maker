// AI-V3: the panel status is stale (model installed through the API). Open and close the model dialog to see if that refreshes it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Download assistant model'))?.click()
await wait(800)
const dlg = document.querySelector('[role=dialog]')
const text = dlg?.innerText.replace(/\s+/g, ' ').slice(0, 300)
;[...(dlg?.querySelectorAll('button') ?? [])].find((b) => /^Close$/.test(b.textContent.trim()))?.click()
await wait(1000)
return { text, placeholder: document.querySelector('.assistant-input textarea')?.placeholder, notInstalled: !!document.querySelector('[data-testid="assistant-not-installed"]') }
