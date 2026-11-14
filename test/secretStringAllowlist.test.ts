import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/**
 * Structure check, not a source hash: the modules that handle PINs, passwords and recovery keys may not grow a NEW
 * `secret|pin|password|recoveryKey|master|auth|next|current: string` field or parameter. A secret is a `SecretInput`
 * (string | Uint8Array) or a `Uint8Array`, so it can be wiped (docs/SECURITY.md). Text that is deliberately still text is
 * listed below with the reason; an entry that no longer matches anything must be deleted, so the list stays honest.
 */
const AUDITED = [
  'src/main/keyring.ts',
  'src/main/projects.ts',
  'src/main/security.ts',
  'src/main/profileRegistry.ts',
  'src/main/profileManager.ts',
  'src/main/library/protect.ts',
  'src/main/kdf.ts',
  'src/main/crypto.ts',
  'src/preload/index.ts',
  'src/renderer/src/components/SecretPad.tsx',
  'src/renderer/src/components/LockScreen.tsx',
  'src/renderer/src/components/SecurityDialog.tsx',
  'src/renderer/src/components/SecurityExtras.tsx',
  'src/renderer/src/components/SecurityReauthGate.tsx',
  'src/renderer/src/components/ProjectProtection.tsx',
  'src/renderer/src/components/ProtectionDialogs.tsx'
]

const RE = /\b(secret|pin|password|recoveryKey|master|auth|next|current)\??: string\b/

interface Allowed {
  file: string
  /** A fragment of the exact line. */
  line: string
  reason: string
}

const ALLOWED: Allowed[] = [
  // Recovery keys are typed or loaded as text and are shown to the user once: display/transport text, not a typed secret.
  { file: 'src/main/keyring.ts', line: 'let recoveryKey: string | undefined', reason: 'generated recovery key text, shown once' },
  { file: 'src/main/keyring.ts', line: 'recoveryKey?: string }', reason: 'return type: generated recovery key text' },
  { file: 'src/main/keyring.ts', line: 'recover(rec: DomainRecord, recoveryKey: string', reason: 'recovery key text typed or loaded from a file' },
  { file: 'src/main/keyring.ts', line: 'recoveryKey: string }>', reason: 'return type: generated recovery key text' },
  { file: 'src/main/projects.ts', line: 'recoveryKey: string, next: SecretInput', reason: 'recovery key text typed or loaded from a file' },
  { file: 'src/main/projects.ts', line: 'recoveryKey?: string }', reason: 'return type: generated recovery key text' },
  { file: 'src/main/projects.ts', line: 'recoveryKey: string }>', reason: 'return type: generated recovery key text' },
  { file: 'src/main/library/protect.ts', line: 'recoveryKey?: string }', reason: 'return type: generated recovery key text' },
  { file: 'src/main/library/protect.ts', line: 'recoveryKey: string, next: SecretInput', reason: 'recovery key text typed or loaded from a file' },
  { file: 'src/preload/index.ts', line: 'recoverSession: (recoveryKey: string', reason: 'recovery key text' },
  { file: 'src/preload/index.ts', line: 'recoverFile: (file: string, recoveryKey: string', reason: 'recovery key text' },
  { file: 'src/preload/index.ts', line: 'protect: (password: Secret, recovery: boolean, filePath: string | null): Promise<{ record: DomainRecord; recoveryKey?: string }>', reason: 'return type: generated recovery key text' },
  { file: 'src/preload/index.ts', line: 'newRecoveryKey: (record: DomainRecord', reason: 'return type: generated recovery key text' },
  { file: 'src/preload/index.ts', line: 'protectSetup: (password: Secret', reason: 'return type: generated recovery key text' },
  { file: 'src/preload/index.ts', line: 'protectRecover: (recoveryKey: string', reason: 'recovery key text' },
  { file: 'src/preload/index.ts', line: 'newSeparateFolder:', reason: 'return type: generated recovery key text' },
  { file: 'src/preload/index.ts', line: 'unlock: async (method: UnlockMethod, secret: string | string[] | Uint8Array)', reason: 'PIN/password/master go as bytes; recovery key text and security answers stay text' },
  // Not secrets: a folder picker's current path, a linked-list pointer.
  { file: 'src/preload/index.ts', line: 'pickFolder: (title: string, current: string | null)', reason: 'a folder path, not a secret' },
  { file: 'src/main/profileRegistry.ts', line: 'private readonly next: string', reason: 'not a secret (a chain pointer)' },
  // Renderer paths still on text; their values already cross IPC as bytes (preload), the renderer copy is the remaining gap.
  { file: 'src/renderer/src/components/LockScreen.tsx', line: 'secret: string | string[]', reason: 'backup unlock: recovery key text, master text and security answers (follow-up: master as bytes)' },
  { file: 'src/renderer/src/components/ProjectProtection.tsx', line: 'unlock: (password: string)', reason: 'follow-up: read the field once into bytes' },
  { file: 'src/renderer/src/components/ProjectProtection.tsx', line: 'recover: (recoveryKey: string, next: string)', reason: 'follow-up: new password as bytes; recovery key text stays' },
  { file: 'src/renderer/src/components/ProtectionDialogs.tsx', line: 'recoveryKey: string', reason: 'generated recovery key text shown once' }
]

test('no new `secret|pin|password|…: string` in the audited secret-handling modules', () => {
  const unlisted: string[] = []
  const used = new Set<Allowed>()
  for (const file of AUDITED) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((text, i) => {
      if (!RE.test(text)) return
      const hit = ALLOWED.find((a) => a.file === file && text.includes(a.line))
      if (hit) used.add(hit)
      else unlisted.push(`${file}:${i + 1}: ${text.trim()}`)
    })
  }
  assert.deepEqual(unlisted, [], 'a new text secret field: use SecretInput/Uint8Array, or add it to ALLOWED with a reason')
  const stale = ALLOWED.filter((a) => !used.has(a)).map((a) => `${a.file}: ${a.line}`)
  assert.deepEqual(stale, [], 'allow-list entries that match nothing any more: delete them')
})
