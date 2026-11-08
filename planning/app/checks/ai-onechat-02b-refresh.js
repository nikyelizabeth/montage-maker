// AI-ONECHAT: the panel still shows "not installed" (status read before the download): open and close the model dialog to refresh it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Download assistant model'))?.click()
await wait(1200)
const dlg = document.querySelector('[role=dialog]')
;[...(dlg?.querySelectorAll('button') ?? [])].find((b) => /^(Close|Done|Cancel)/.test(b.textContent.trim()))?.click()
await wait(1500)
return { notInstalled: !!document.querySelector('[data-testid="assistant-not-installed"]'), textarea: !!document.querySelector('.assistant-input textarea:not([disabled])') }
