// After a restart with no lock and "Open automatically" on: no home page, the app opens straight away.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 40 && !document.querySelector('.app'); i++) await sleep(250)
await sleep(500)
const r = { app: !!document.querySelector('.app'), home: !!document.querySelector('.home-page'), inert: document.querySelector('.app')?.inert ?? null }
return { ...r, pass: r.app && !r.home && r.inert === false }
