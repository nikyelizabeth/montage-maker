// Skip first-run setup ("Finish later"), then report whether a project is open.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = (t) => [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim().startsWith(t))
b('Finish later')?.click()
await wait(1500)
const again = b('Finish later')
return { stillSetup: !!again, title: document.title, scenes: window.__mmPreview?.project.arrangement.scenes.length, media: window.__mmPreview?.project.media.length, dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 120)) }
