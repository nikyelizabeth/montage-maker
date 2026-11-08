const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim() === 'Advanced')?.click()
await wait(1200)
const pop = document.querySelector('[aria-label="Show Timeline in its own window"]')
pop?.click()
await wait(3000)
return { clicked: !!pop, hereHasCanvas: !!document.querySelector('.tl-canvas'), rate: window.__mmPreview.getState().rate }
