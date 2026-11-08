const sc = document.querySelector('.tl-scroll')
const eng = window.__mmPreview
return { text: sc.innerText.replace(/\s+/g, ' ').slice(0, 400), kids: [...sc.children].map((c) => c.className + ':' + Math.round(c.getBoundingClientRect().height)), clips: eng.project.arrangement.scenes[0].panels.map((p) => p.clips.length), allCollapsed: [...sc.querySelectorAll('[class*=group]')].length }
