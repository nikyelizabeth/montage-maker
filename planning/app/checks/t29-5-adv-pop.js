// Switch to Advanced, then pop the Timeline out.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click()
await wait(1500)
const pop = [...document.querySelectorAll('[aria-label^="Show"][aria-label$="in its own window"]')]
const names = pop.map((p) => p.getAttribute('aria-label'))
const tl = pop.find((p) => /Timeline/.test(p.getAttribute('aria-label')))
tl?.click()
await wait(2500)
return { names, clicked: !!tl }
