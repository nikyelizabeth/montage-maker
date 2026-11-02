// Builds and packages for Windows: `node scripts/dist.mjs stable` or `node scripts/dist.mjs dev`.
// A development package is "Montage Maker Dev" with its own app id, so its installer never replaces the
// stable installation (and the build's channel gives it its own data, work and output folders).
// Update channels (src/shared/updates.ts): stable builds follow ordinary releases (`latest.yml`); development builds
// follow only prereleases whose version is `x.y.z-preview.N` and ignore every other release.
// Nothing is uploaded here (`--publish never`); releases are published to the public releases repository by hand.
import { execSync } from 'node:child_process'

const channel = process.argv[2] === 'stable' ? 'stable' : 'dev'
const env = { ...process.env, MM_CHANNEL: channel }
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env })

run('npx electron-vite build')
const identity = channel === 'dev' ? ' -c.appId=com.montagemaker.app.dev "-c.productName=Montage Maker Dev" -c.directories.output=dist-dev' : ''
run(`npx electron-builder --win --publish never${identity}`)
