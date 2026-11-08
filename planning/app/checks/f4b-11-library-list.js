const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Library')?.click()
await wait(2000)
const lib = await window.api.library?.list?.().catch((e) => 'ERR ' + e.message)
return { body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 900), lib: Array.isArray(lib) ? lib.map((m) => ({ n: m.name ?? m.title ?? m.path, k: m.kind, p: m.path })) : typeof lib }
