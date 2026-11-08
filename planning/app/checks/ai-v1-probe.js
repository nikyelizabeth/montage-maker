// Probe: what the fresh test instance shows (buttons, headings, any lock/setup screen).
const btns = [...document.querySelectorAll('button')].map((b) => (b.textContent || b.title || '').trim()).filter(Boolean).slice(0, 40)
const heads = [...document.querySelectorAll('h1,h2,h3')].map((h) => h.textContent.trim()).slice(0, 15)
return { title: document.title, btns, heads, body: document.body.innerText.slice(0, 400) }
