// F3: what screen is the fresh instance on?
return { title: document.title, buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40), text: document.body.innerText.slice(0, 400) }
