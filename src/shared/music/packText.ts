/** Fixed reason codes for sample pack indexing (DAW-D13c2) and their user text. No path, no raw error text. */
export type PackRefusal = 'unreadable' | 'excluded' | 'too-large' | 'not-json' | 'not-manifest' | 'bad-name' | 'bad-licence' | 'too-many-files' | 'bad-file' | 'bad-path' | 'duplicate-path' | 'too-big-total'

export const PACK_REFUSAL_TEXT: Record<PackRefusal, string> = {
  unreadable: 'The folder has no readable pack.json.',
  excluded: 'That folder cannot be indexed as a pack.',
  'too-large': 'The pack manifest is too large.',
  'not-json': 'The pack manifest is not valid JSON.',
  'not-manifest': 'The pack manifest does not have the expected fields.',
  'bad-name': 'The pack name is missing or invalid.',
  'bad-licence': 'The pack licence text is invalid.',
  'too-many-files': 'The pack lists too many files.',
  'bad-file': 'A file entry in the pack manifest is invalid.',
  'bad-path': 'A file path in the pack manifest is not allowed.',
  'duplicate-path': 'The pack manifest lists the same path twice.',
  'too-big-total': 'The pack total size is out of range.'
}
