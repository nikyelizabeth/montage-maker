// check: oneoff owner=wait retire-after=never
// Waits N seconds (default 120). Run: node planning/app/checks/wait.mjs 120
await new Promise((r) => setTimeout(r, Number(process.argv[2] ?? 120) * 1000))
console.log('waited')
