// check: oneoff owner=p-acc2-poll-gone retire-after=never
// Usage: node planning/app/checks/p-acc2-poll-gone.mjs <folder> [seconds=30]  — polls until the folder is gone.
import { existsSync, readdirSync } from 'node:fs'
const [dir, secs = '30'] = process.argv.slice(2)
const t0 = Date.now()
while (Date.now() - t0 < Number(secs) * 1000) {
  if (!existsSync(dir)) { console.log(JSON.stringify({ dir, gone: true, afterMs: Date.now() - t0 })); process.exit(0) }
  await new Promise((r) => setTimeout(r, 500))
}
console.log(JSON.stringify({ dir, gone: false, afterMs: Date.now() - t0, left: readdirSync(dir).slice(0, 10) }))
process.exit(2)
