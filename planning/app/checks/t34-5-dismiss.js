// P4: dismiss first-run setup ("Finish later"), report the main window.
const b = [...document.querySelectorAll('button, a')].find((e) => /finish later/i.test(e.textContent || ''))
if (b) b.click()
await new Promise((r) => setTimeout(r, 800))
return { dismissed: !!b, setupOpen: /Set up Montage Maker/.test(document.body.innerText), title: document.title }
