// G1: what is on screen in the fresh instance.
return { title: document.title, buttons: [...document.querySelectorAll('button')].slice(0, 40).map((b) => b.textContent.trim().slice(0, 40)), hasEngine: !!window.__mmPreview }
