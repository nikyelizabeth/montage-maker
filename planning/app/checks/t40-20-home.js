// T40: click the home-page tile (the app opens behind it once started).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tile = document.querySelector('.home-page button, .home-page [role=button], .home-page a')
const label = tile?.innerText
tile?.click()
await wait(1500)
return { label, stillHome: !!document.querySelector('.home-page'), text: document.body.innerText.slice(0, 200) }
