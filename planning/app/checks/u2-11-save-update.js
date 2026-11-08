// Save Project & Update on a saved, dirty project: saves in place, verifies, rechecks blockers, restarts to install.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '⋯').click()
await wait(300)
;[...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').includes('About and updates')).click()
await wait(600)
document.querySelector('[data-testid="updates-install-now"]').click()
await wait(600)
const asked = document.querySelector('[data-testid="install-flow"]')?.querySelector('h2')?.textContent
document.querySelector('[data-testid="install-save"]').click()
const seen = []
for (let i = 0; i < 12; i++) {
  await wait(250)
  seen.push(document.querySelector('[data-testid="install-flow"]')?.innerText?.replace(/\n+/g, ' / ').slice(0, 140) ?? null)
}
return { asked, seen: [...new Set(seen)] }
