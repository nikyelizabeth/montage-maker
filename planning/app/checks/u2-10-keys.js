// Keyboard: Esc cancels; the discard confirmation is reached only by its own button, and Enter/Esc there go back.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (k, el = document.activeElement) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
const flow = () => document.querySelector('[data-testid="install-flow"]')
const out = {}
document.querySelector('[data-testid="install-discard"]')?.click()
await wait(400)
out.discardTitle = flow()?.querySelector('h2')?.textContent
out.discardFocus = document.activeElement.textContent.trim()
out.discardButtons = [...flow().querySelectorAll('button')].map((b) => b.textContent.trim())
// Enter pressed on the dialog itself (focus lost) goes back, never confirms.
key('Enter', flow())
await wait(300)
out.afterEnterOnDiscard = flow()?.querySelector('h2')?.textContent
document.querySelector('[data-testid="install-discard"]').click()
await wait(300)
key('Escape')
await wait(300)
out.afterEscOnDiscard = flow()?.querySelector('h2')?.textContent
await wait(200)
out.focusBack = document.activeElement.textContent.trim()
key('Escape')
await wait(500)
out.flowAfterEsc = !!flow()
out.unsavedStill = /Unsaved/.test(document.body.innerText)
return out
