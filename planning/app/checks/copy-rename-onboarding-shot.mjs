// check: oneoff owner=copy-rename-onboarding-shot retire-after=never
// UX-rename-baseline-signoff-b CP4: copy the onboarding step 2 shot into the fidelity reports folder.
// Run from the repo root: node planning/app/checks/copy-rename-onboarding-shot.mjs
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const src = join('planning', 'app', 'shots', 'onboarding-1440x900', 'onboarding-step2-what-to-make.png')
const dstDir = join('planning', 'reports', 'fidelity')
mkdirSync(dstDir, { recursive: true })
const dst = join(dstDir, 'UX-rename-onboarding-1440x900-step2-what-to-make.png')
copyFileSync(src, dst)
console.log(`copied ${src} -> ${dst}`)
