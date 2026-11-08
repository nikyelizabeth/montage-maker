// Upgraded settings without a name (no lock): "What should we call you?" comes first, then the home page.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 40 && !document.querySelector('.name-prompt'); i++) await sleep(250)
const prompt = document.querySelector('.name-prompt')
const title = prompt?.querySelector('h2')?.textContent ?? null
const introShown = !!document.querySelector('[aria-labelledby="intro-title"]')
const homeShown = !!document.querySelector('.home-page')
return { title, introShown, homeShown, pass: title === 'What should we call you?' && !introShown && !homeShown }
