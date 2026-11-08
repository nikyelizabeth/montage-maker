const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let d = document.querySelector('[aria-labelledby="signout-title"]')
if (!d) {
  const so = [...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('Sign out'))
  so?.click()
  await sleep(1000)
  d = document.querySelector('[aria-labelledby="signout-title"]')
}
return { text: d?.innerText ?? null, buttons: [...(d?.querySelectorAll('button') ?? [])].map((b) => b.innerText.trim()) }
