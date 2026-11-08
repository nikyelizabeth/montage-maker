// Where is the app: which screen, which buttons.
return { text: document.body.innerText.slice(0, 500), buttons: [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).slice(0, 20), addTile: !!document.querySelector('[data-tile="add-account"]') }
