// Restart & Install Now with an unsaved project: the "Save your project before updating?" dialog and its default button.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.querySelector('[data-testid="updates-install-now"]').click()
await wait(800)
const flow = document.querySelector('[data-testid="install-flow"]')
return {
  text: flow?.innerText ?? null,
  buttons: [...(flow?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim()),
  focused: document.activeElement?.textContent?.trim() ?? null,
  primaryClass: document.querySelector('[data-testid="install-save"]')?.className ?? null
}
