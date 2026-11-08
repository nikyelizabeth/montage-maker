const wait = (ms) => new Promise((r) => setTimeout(r, ms));
[...document.querySelectorAll('.modal button')].find((b) => b.textContent.trim() === "Don't save")?.click()
await wait(2500)
return { head: document.body.innerText.slice(0, 160), media: window.__mmPreview?.project?.media?.length, title: document.title }
