// Click the unprotected "Tester" profile card (no PIN) and report the state.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const card = [...document.querySelectorAll('button')].find((b) => /Tester/.test(b.textContent))
card?.click()
await wait(2500)
return { clicked: !!card, hasPreview: !!window.__mmPreview, scenes: window.__mmPreview?.project.arrangement.scenes.map((s) => s.panels.length), title: document.title, text: document.body.innerText.slice(0, 200) }
