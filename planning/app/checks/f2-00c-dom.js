const hit = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /Choose who/.test(x.textContent))
const chain = []
for (let n = hit; n && chain.length < 6; n = n.parentElement) chain.push(`${n.tagName}.${n.className}`)
const btns = hit ? [...hit.closest('div[class]')?.parentElement?.querySelectorAll('button, [role=button], [tabindex]') ?? []].map((b) => `${b.tagName}:${b.textContent.trim().slice(0, 20)}`) : []
return { found: !!hit, chain, btns, aria: [...document.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label')).filter((t) => /Tester|Open/.test(t)).slice(0, 5) }
