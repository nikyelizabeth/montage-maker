const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button[aria-label="Pause"]')].find((b) => b.offsetParent !== null)?.click()
await wait(500)
return 'paused'
