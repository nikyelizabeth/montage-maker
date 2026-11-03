# Profiles registry and hidden-slot crypto: design (P2, written before code)

Status: design for plan task P2 (`2026-11-02-profiles-plan.md` 2.3, 3.5, 10.6). Reviewed by `senior-engineer` before implementation (result at the end). Code: `src/shared/profiles.ts` (types and rules, no Node imports), `src/main/profileRegistry.ts` (file format, crypto, transactions).

## 1. Goals and non-goals
- Goal: one file, `profiles.bin`, that lists visible profiles in the clear and can carry hidden profiles that cannot be told apart from random bytes without the right username and password.
- Goal: wrong password and "no such profile" are the same work and the same answer.
- Goal: no registry bytes from before a visible-to-hidden change survive in `profiles.bin`, `profiles.bin.bak` (best effort for the old file's disk clusters).
- Non-goal: secrecy of visible entries (a person who can read the file sees them), tamper-proofing against someone who can write the file (the file MAC is keyless: it detects damage, not an attacker). Admin flags live in the clear and gate UI only.
- Non-goal: hiding that a registry exists, or hiding the number of visible profiles. The hidden region is always full-size random-looking data, so its occupancy is not visible.

## 2. File format (version 1, big-endian)
```
header   64 bytes   "MMPR" | ver u8=1 | flags u8=0 | rsv u16 | counter u64 | m u32 | t u32 | p u32 | fileSalt 16 | 20 random bytes
visible  16 slots x 36864 bytes
hidden   256 slots x 2048 bytes
footer   32 bytes   HMAC-SHA256 over everything before it; key = SHA256("mm:registry:mac:v1" || fileSalt)  (derived from nothing secret)
```
Total about 1.1 MB. The footer detects truncation and damage and selects `.bak` when the main file is bad.

- `fileSalt` is random, created with the file and constant for its life (hidden keys depend on it, so it cannot change on rewrite without every hidden user's password). Argon2id parameters `m,t,p` are in the header, checked with `isAcceptedArgon2` before use, and also bound into every hidden slot's AAD.
- **Visible slot**: `"MMV1" | u32 length | UTF-8 JSON | random padding`. Parsed only if the magic, the length and the JSON schema are valid; anything else counts as empty. An empty visible slot is fresh random bytes on every write.
- **Hidden slot**: `nonce 12 | AES-256-GCM ciphertext (2048-12-16) | tag 16`. Plaintext is `u32 length | JSON | random padding`. AAD = `"mm:registry:hidden:v1|" + hex(fileSalt) + "|" + slotIndex + "|" + m + "," + t + "," + p`. An empty hidden slot is random bytes; it is indistinguishable from an occupied one.
- Counter: u64, +1 on every write. On load the valid file (main or `.bak`) with the higher counter wins, so a stale `.bak` cannot roll the registry back over a good main file.

## 3. Hidden keys and lookup
- Secret = `NFKC(trim(username)).toLowerCase() + "\0" + password` (password NFKC by `deriveArgon2`). Key `K = Argon2id(secret, salt = fileSalt, context = "mm:registry:hidden:v1")` with the header parameters (default 64 MiB, t=3, p=1).
- Slot position `i = u32(HKDF-SHA256(K, info = "mm:registry:slotindex:v1")) mod 256`, the slot cipher key is `HKDF(K, "mm:registry:slotkey:v1")` (so the position and the AES key are separate outputs). One position per secret: a lookup is exactly one Argon2id derivation plus one AES-GCM attempt on one slot, whatever the answer (found, wrong password, never existed, empty username). No early exit, no branch on slot content before the GCM attempt completes. Both outcomes return the same `null`.
- Minimum for a hidden profile: password of at least 8 characters and a username of 3 to 32 characters (registry-level floor; the manager UI may demand more).
- **Collision risk (stated, accepted):** two different secrets can map to the same position (probability 1/256 per existing hidden profile). The registry cannot see whether a slot is occupied by someone else's profile, so a creation at that position would overwrite it. Mitigations: 256 positions; creation refuses when the chosen position already decrypts with the new key (same credentials); the UI (P10) tells the creator to add the hidden profile only when needed. Residual: documented in the threat model; an overwritten hidden profile's data folder remains on disk but its location (kept only in the slot) is lost.

## 4. Transactions, locking, rewriting
- Every change is `lock -> read -> change in memory -> write -> unlock`. The lock is a pipe bound as first instance (`ipcLock.tryAcquire`, name `mm-registry-<sha256(lowercase resolved root)[0:16]>`), retried with jitter up to 10 s; in-process calls are also serialized by a promise queue. No lock file, no stale takeover.
- **Rewrite on every use**: sign-in (`openHidden`, `touch`) and every change write the whole file (new counter, fresh random header tail, fresh padding in every visible slot, fresh random in empty visible slots, a fresh nonce for the hidden slot whose key the caller holds). File mtime therefore says nothing about which profile signed in. Hidden slots whose key is not held cannot be re-encrypted and are copied verbatim; an observer comparing two snapshots can see which hidden-region slots ever change. This is a stated residual (single-snapshot secrecy only).
- Write path: `writeAtomic(main)`, but first the previous generation is moved to `.bak` (`writeAtomic(bak, previousBytes)`), so `.bak` is always one valid generation behind. If the main file is damaged and `.bak` is valid, the registry reads `.bak` and heals on the next write.
- **Scrubbing write** (visible-to-hidden, remove, and any change that removes visible bytes): `.bak` is written as a copy of the NEW file (not the previous generation) and the previous `profiles.bin` and `.bak` are first overwritten in place with random bytes of the same length (best effort; NTFS may keep old clusters or shadow copies; stated in the threat model). A visible-only index file is not created (none exists today, none is created later for hidden profiles; if one is added for speed it is regenerated from visible entries on every write).
- A hidden profile's process keeps its slot key in memory (`HiddenHandle`) to update `lastUsed` and `location`, and calls `handle.zero()` when the profile locks or signs out.
- Decoy folders: three empty random 16-hex folders are created next to the profile folders at the first creation of the registry (never listed anywhere).

## 5. Operations (each one transaction)
`init`, `peekVisible` (read only), `touch` (rewrite only), `addVisible`, `updateVisible`, `removeVisible` (scrub), `createHidden`, `openHidden` (rewrite, updates `lastUsed`), `updateHidden`, `removeHidden`, `makeHidden(visibleId, username, password)` (visible removed and hidden written in the same write, scrub), `makeVisible(handle)` (reverse; needs a free visible slot).
Rules enforced here: 16 visible slots (the 17th is refused); display name 1-40 characters; visible usernames and hidden usernames are lowercase NFKC; visible `usernameHash` (SHA-256 of fileSalt and username) must be unique among visible profiles; hidden profiles are never admin; profile folder ids are random 16 hex and unique across visible entries; avatars only on visible entries, PNG or JPEG, at most 128x128 and 24 KB (checked by reading the image header; re-encoding happens at import in the UI task).

## 6. Threat model notes for P14
- Protects: a person with a copy of `profiles.bin` and no credentials cannot tell whether a hidden profile exists, who it is, or where its folder is.
- Does not protect: weak passwords (Argon2id raises cost, not the floor); someone who can write the file (admin flags, deleting a slot); two snapshots over time (see section 4); NTFS shadow copies and unallocated clusters of old versions; the existence of the folder itself on disk; malware as the same Windows account.
- Admins cannot see hidden profiles because the admin's process has no key for them; the admin flag never grants decryption.

## 7. Senior-engineer review (design only, 2026-11-02) and what changed
Verdict: proceed with changes. Crypto, single-lookup constant work, AAD and unbiased index (256 divides 2^32) judged sound; no wrong-password/no-slot distinguisher found. Accepted and built in:
1. **Scrub ordering (blocker).** Writing is now: write and fsync `profiles.bin.new`; overwrite the old main and `.bak` in place (r+, fsync); rename `.new` over main; rewrite `.bak`. The loader also reads `.new`, so a crash at any point leaves a valid generation. Section 4 above is superseded: **every** write scrubs (about 1 MB), there is no scrub flag, and `.bak` is a copy of the same generation (damage protection, not rollback protection). Ties: highest counter wins, main first. Leftover `profiles.bin*.tmp` files are scrubbed and removed under the lock at every transaction.
2. **Collisions (blocker).** Each hidden profile is stored in **3** slots (`HKDF(root, "slotindex:v1:j") mod 256`, distinct), each copy with its own nonce and padding. Lookup tries all 3 without early exit (Argon2id still dominates the work). Any surviving copy opens the profile and the sign-in rewrite heals missing copies. A profile is lost only if all 3 copies are overwritten. Creation refuses if any of its 3 positions already decrypts with the new key.
3. **Argon2 outside the lock.** `prepare()` reads the (constant) salt and parameters and derives before the pipe lock is taken; the transaction only checks the salt is unchanged.
4. **Sign-in rewrite is best effort.** `openHidden` looks up outside the lock and a failed rewrite (busy, read-only) is ignored; only `lastUsed` is lost.
5. Hidden create is refused when the username matches a visible profile's `usernameHash`. The sign-in flow (P7/P10) must always run the hidden lookup after a visible match or password fails (decided there).
6. Normalization is NFKC, then trim, then lowercase. Plaintext of a hidden slot is capped by the slot size and refused when too long.
7. P14 notes: the in-place overwrite does not hold on compressed, sparse, EFS or ReFS volumes, OneDrive-synced folders or SSD wear levelling; the keyless MAC is a checksum only (header parameters can be altered by anyone who can write the file); recommend a registry location outside synced folders.
