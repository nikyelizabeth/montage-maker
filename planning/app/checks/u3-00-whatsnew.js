// What's New screen after an update (seeded updates.json: seenVersion 1.4.0, notes for 1.5.0).
const dlg = document.querySelector('[data-testid="whats-new"]')
const result = { shown: !!dlg, text: dlg ? dlg.innerText.slice(0, 300) : null }
return result
