// Closes Preferences, opens the Assistant panel, ticks "Ask online" and reports what the panel offers.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('.modal button')].find((b) => b.textContent.trim() === 'Close')?.click()
await wait(400)
if (!document.querySelector('[data-testid=assistant-panel]')) {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Assistant')?.click()
  await wait(800)
}
const row = document.querySelector('[data-testid=assistant-online]')
const cb = row?.querySelector('input[type=checkbox]')
cb?.click()
await wait(300)
return {
  panel: !!document.querySelector('[data-testid=assistant-panel]'),
  toggle: !!row,
  checked: cb?.checked,
  rowText: row?.textContent,
  placeholder: document.querySelector('textarea[aria-label="Question for the assistant"]')?.placeholder,
  textareaDisabled: document.querySelector('textarea[aria-label="Question for the assistant"]')?.disabled
}
