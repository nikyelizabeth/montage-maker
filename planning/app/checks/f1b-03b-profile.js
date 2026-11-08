// F1b: the profile chooser appeared after the reload: choose the test profile, then scroll the Preview card into view.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const t = [...document.querySelectorAll('button, [role="button"], div')].find((e) => e.children.length < 4 && /^TTester\s*Open$|^Tester\s*Open$/.test(e.textContent.trim().replace(/\n/g, '')))
t?.click()
await wait(1500)
return { clicked: !!t, chooser: /Choose who/.test(document.body.innerText), media: window.__mmPreview?.project?.media?.length }
