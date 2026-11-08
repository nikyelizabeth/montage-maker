// Dismiss the first-run name prompt so What's New is on top, then close it with Continue and confirm it does not return.
const click = (re) => { const b = [...document.querySelectorAll('button')].find((x) => re.test(x.textContent || '')); if (b) b.click(); return !!b }
const nameContinue = document.querySelector('[data-testid="whats-new"]') ? null : null
const hadName = document.body.innerText.includes('What should we call you?')
if (hadName) click(/^Continue$/)
await new Promise((r) => setTimeout(r, 800))
const dlg = document.querySelector('[data-testid="whats-new"]')
return { hadName, whatsNewVisible: !!dlg, title: dlg?.querySelector('h2')?.textContent }
