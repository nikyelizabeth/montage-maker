// check: oneoff owner=ai-v3-llama retire-after=never
// AI-V3: print the running llama-server.exe processes (node planning/app/checks/ai-v3-llama.mjs).
import { execFileSync } from 'node:child_process'
const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq llama-server.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8' })
const rows = out.split(/\r?\n/).filter((l) => /llama-server/i.test(l))
console.log(JSON.stringify({ count: rows.length, rows }))
