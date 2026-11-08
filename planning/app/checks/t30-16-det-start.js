const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button[aria-label="Reverse"]')].find((b) => b.offsetParent !== null).click()
await wait(600)
return 'reversing'
