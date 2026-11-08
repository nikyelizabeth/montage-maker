// Close the first-run setup (Finish later) so the What's New dialog underneath is visible, then report it.
const later = [...document.querySelectorAll('button, a')].find((b) => /Finish later/.test(b.textContent || ''))
if (later) later.click()
await new Promise((r) => setTimeout(r, 800))
const dlg = document.querySelector('[data-testid="whats-new"]')
return { setupClosed: !document.body.innerText.includes('Set up Montage Maker'), whatsNewVisible: !!dlg, title: dlg?.querySelector('h2')?.textContent }
