// `account-settings.json` in the registry root: who may add accounts and whether Guest is offered (shared/accounts.ts).
// Plain text on purpose: the picker (which never holds a secret) must read it. Like the visible part of the registry, a person
// with file access to this Windows account could edit it; the settings only open the doors the picker draws, they gate no data.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'
import { defaultAccountSettings, normalizeAccountSettings, type AccountSettings } from '../shared/accounts'

export const ACCOUNT_SETTINGS_FILE = 'account-settings.json'

export async function readAccountSettings(root: string): Promise<AccountSettings> {
  try {
    return normalizeAccountSettings(JSON.parse(await readFile(path.join(root, ACCOUNT_SETTINGS_FILE), 'utf8')))
  } catch {
    return defaultAccountSettings()
  }
}

export const writeAccountSettings = (root: string, s: AccountSettings): Promise<void> =>
  writeAtomic(path.join(root, ACCOUNT_SETTINGS_FILE), JSON.stringify(normalizeAccountSettings(s)))
