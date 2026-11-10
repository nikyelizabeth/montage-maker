/**
 * Private GitHub PRE-RELEASE for private-dev builds.
 * Never public. Only deletes assets/tags created by this script (dev-N), never milestone/stable.
 */
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const KEEP = 10

export function findInstaller(root) {
  const dir = join(root, 'dist')
  if (!existsSync(dir)) return null
  const files = readdirSync(dir).filter((n) => /\.exe$/i.test(n) && !/uninstall/i.test(n))
  // Prefer Setup installer
  const setup = files.find((n) => /Setup/i.test(n)) || files[0]
  return setup ? join(dir, setup) : null
}

export function findFfmpegSourceArchive(root) {
  const dir = join(root, 'artifacts', 'ffmpeg', 'source')
  if (!existsSync(dir)) return null
  const files = readdirSync(dir).filter((n) => /corresponding-source.*\.tar\.gz$/i.test(n) || /\.tar\.gz$/i.test(n))
  return files[0] ? join(dir, files[0]) : null
}

/**
 * Publish with gh. Requires GH_TOKEN and network. Never makes the release public.
 * @returns {{ ok: boolean, url?: string, detail: string }}
 */
export function publishPrivatePrerelease(opts) {
  const { root, plan, changelogPath, dryRun = false } = opts
  if (!process.env.GH_TOKEN && !dryRun) {
    return { ok: false, detail: 'GH_TOKEN not set — packaging only; nothing published' }
  }
  const installer = findInstaller(root)
  if (!installer) return { ok: false, detail: 'no installer in dist/' }
  const source = findFfmpegSourceArchive(root)
  const repo = process.env.MM_DEVBUILD_REPO || 'nikyelizabeth/montage-maker-releases'
  const title = `Private dev ${plan.version}`
  const notesFile = changelogPath
  const args = [
    'release',
    'create',
    plan.tag,
    installer,
    ...(source ? [source] : []),
    ...(notesFile && existsSync(notesFile) ? ['--notes-file', notesFile] : ['--notes', `Private-dev ${plan.version}`]),
    '--title',
    title,
    '--prerelease',
    '--repo',
    repo
  ]
  if (dryRun) {
    return { ok: true, detail: `dry-run: gh ${args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}` }
  }
  try {
    execSync(`gh ${args.map((a) => `"${a.replace(/"/g, '\\"')}"`).join(' ')}`, {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
      shell: true
    })
  } catch (e) {
    return { ok: false, detail: `gh release create failed: ${e && e.message ? e.message : e}` }
  }
  const url = `https://github.com/${repo}/releases/tag/${plan.tag}`
  pruneOldDevReleases({ repo, keep: KEEP, currentN: plan.n })
  return { ok: true, url, detail: `published ${plan.tag}` }
}

/** Delete only tags matching `dev-<N>` older than keep; never touches non-dev tags. */
export function pruneOldDevReleases({ repo, keep, currentN, listFn, deleteFn }) {
  const list =
    listFn ||
    (() => {
      try {
        const out = execSync(`gh release list --repo ${repo} --limit 50`, { encoding: 'utf8' })
        return out
          .split(/\r?\n/)
          .map((line) => {
            const m = /\b(dev-\d+)\b/.exec(line)
            return m ? m[1] : null
          })
          .filter(Boolean)
      } catch {
        return []
      }
    })
  const del =
    deleteFn ||
    ((tag) => {
      try {
        execSync(`gh release delete ${tag} --repo ${repo} --yes`, { stdio: 'inherit', shell: true })
        execSync(`git push origin :refs/tags/${tag}`, { stdio: 'inherit', shell: true })
      } catch {
        /* best-effort */
      }
    })
  const tags = [...new Set(list())]
    .map((t) => ({ t, n: Number(/^dev-(\d+)$/.exec(t)?.[1]) }))
    .filter((x) => Number.isFinite(x.n))
    .sort((a, b) => b.n - a.n)
  const removed = []
  for (const x of tags.slice(keep)) {
    if (x.n === currentN) continue
    del(x.t)
    removed.push(x.t)
  }
  return removed
}

export function writeLatestPointer(root, plan, publish) {
  const file = join(root, 'planning', 'DEVBUILD-LATEST.md')
  const body = [
    '# DEVBUILD-LATEST',
    '',
    `Version: \`${plan.version}\``,
    `Tag: \`${plan.tag}\``,
    `Git: \`${plan.shaFull}\``,
    `Published: ${publish?.url || '(local only — not uploaded)'}`,
    `Detail: ${publish?.detail || ''}`,
    '',
    'See `planning/logs/devbuild/CHANGELOG-dev-' + plan.n + '.md`.',
    ''
  ].join('\n')
  writeFileSync(file, body, 'utf8')
  return file
}
