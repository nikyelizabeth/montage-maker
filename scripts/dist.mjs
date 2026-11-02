// Builds and packages for Windows: `node scripts/dist.mjs stable` or `node scripts/dist.mjs dev`.
// A development package is "Montage Maker Dev" with its own app id, so its installer never replaces the
// stable installation (and the build's channel gives it its own data, work and output folders).
// Update channels (src/shared/updates.ts): stable builds follow ordinary releases (`latest.yml`); development builds
// follow only prereleases whose version is `x.y.z-preview.N` and ignore every other release.
// The build writes `latest.yml` (stable) or `preview.yml` (dev) next to the installer, and `app-update.yml` into the app.
// Nothing is uploaded unless a GH_TOKEN is set in the environment of the person releasing (then `--publish always`
// would be their explicit choice: pass `--upload`). Without the flag nothing is ever uploaded. See docs/RELEASING.md.
// A token is never read from, or written to, any file in the repository.
import { execSync } from 'node:child_process'

const channel = process.argv[2] === 'stable' ? 'stable' : 'dev'
const upload = process.argv.includes('--upload')
if (upload && !process.env.GH_TOKEN) {
  console.error('--upload needs GH_TOKEN set in your environment. Nothing was built or uploaded. See docs/RELEASING.md.')
  process.exit(1)
}
const env = { ...process.env, MM_CHANNEL: channel }
if (!upload) delete env.GH_TOKEN // the build itself never sees a token it wasn't asked to use
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env })

run('npx electron-vite build')
const identity =
  channel === 'dev'
    ? ' -c.appId=com.montagemaker.app.dev "-c.productName=Montage Maker Dev" -c.directories.output=dist-dev -c.publish.provider=github -c.publish.owner=nikyelizabeth -c.publish.repo=montage-maker-releases -c.publish.channel=preview -c.publish.releaseType=prerelease'
    : ''
run(`npx electron-builder --win --publish ${upload ? 'always' : 'never'}${identity}`)
