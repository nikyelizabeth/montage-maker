// check: oneoff owner=p-acc-guestdir retire-after=never
// Usage: node planning/app/checks/p-acc-guestdir.mjs <folder>  — does the folder exist, and how many files does it hold?
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
const dir = process.argv[2]
const count = (d) => { let n = 0; for (const e of readdirSync(d)) { const p = join(d, e); n += statSync(p).isDirectory() ? count(p) : 1 } return n }
console.log(JSON.stringify({ dir, exists: existsSync(dir), files: existsSync(dir) ? count(dir) : 0, listing: existsSync(dir) ? readdirSync(dir).slice(0, 12) : [] }))
