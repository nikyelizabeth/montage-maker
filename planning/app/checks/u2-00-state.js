const btns = () => [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40)
return { title: document.title, modal: document.querySelector('.modal')?.innerText?.slice(0, 400) ?? null, buttons: btns() }
