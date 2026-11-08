// F1: the Storyboard Outline lists the drawn panel (Panel 5) under the scene.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ol = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Outline')
ol?.click()
await wait(800)
const tree = document.querySelector('[role="tree"], .sb-outline, [class*="outline"]')
const text = (tree?.innerText ?? '').replace(/\s+/g, ' ')
return { clicked: !!ol, treeFound: !!tree, text: text.slice(0, 400), hasPanel5: /Panel 5/.test(text) }
