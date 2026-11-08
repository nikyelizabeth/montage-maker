document.querySelector('a[href="mm-user://form"]').click()
await new Promise((r) => setTimeout(r, 1500))
return { html: document.body.innerHTML.slice(0, 1500) }
