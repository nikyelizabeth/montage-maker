// Where the app is: setup/lock screens, tabs, jobs, and the output folder setting.
const tabs = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => t.length < 30).slice(0, 40)
const jobs = await window.api.jobs.list()
const s = await window.api.settings?.get?.().catch?.(() => null)
return { title: document.title, h: [...document.querySelectorAll('h1,h2,h3')].map((h) => h.textContent).slice(0, 10), tabs, jobs: jobs.length, outputDir: s?.outputDir, apiKeys: Object.keys(window.api).slice(0, 60) }
