// check: oneoff owner=u4d-wait-build retire-after=never
// Waits (up to 9 min) until the u4b-build.mjs run has printed "built under":  node planning/app/checks/u4d-wait-build.mjs
import { readFileSync } from 'node:fs'
const out = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\claude\\C--Users-nickh-Projects-montage-maker-dev\\7e3c6946-5748-4ea7-98ec-d5ecaf719f73\\tasks\\bmey9y9yp.output'
const done = () => { try { return /built under/.test(readFileSync(out, 'utf8')) } catch { return false } }
const end = Date.now() + 9 * 60 * 1000
while (Date.now() < end && !done()) await new Promise((r) => setTimeout(r, 5000))
console.log(done() ? 'build finished' : 'not finished yet')
