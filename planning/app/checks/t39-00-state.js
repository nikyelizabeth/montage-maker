return { url: location.href, text: document.body.innerText.slice(0, 1500), buttons: [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean).slice(0, 40) }
