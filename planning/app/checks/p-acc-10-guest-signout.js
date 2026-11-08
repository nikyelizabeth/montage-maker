// Click the guest's "Delete everything and sign out" (the window closes, so do not wait for a result).
const b = [...document.querySelectorAll('[aria-labelledby="signout-title"] button')].find((x) => x.innerText.includes('Delete everything'))
setTimeout(() => b.click(), 100)
return 'clicked'
