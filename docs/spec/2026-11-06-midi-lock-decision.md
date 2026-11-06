# MIDI lifecycle decision brief (DAW-D3j)

Status: production capture stays hidden. This brief records a demonstrated limitation; it does not authorize a new security policy or architecture. Existing audio recording remains unchanged.

## Measured conflict

`security.lock()` sets `locked = true` before its synchronous `beforeLock` hook, then erases the live key in `finally`. The ordinary provider is already unavailable inside the hook. `MidiRecordingCapture` leases native packets asynchronously and checks authority after every request. `MidiRecordingJournal` seals records synchronously with the current provider and retains no key: only ciphertext already sealed before lock can finish writing afterward. Revocation correctly retains unread packets in native memory without acknowledging or newly sealing them.

The app's lock hook stops the audio service after legacy audio stop. Native input rings/leases belong to that process. Stopping it destroys any MIDI packets not yet journaled. Waiting for a poll, reducing its interval, keeping the service alive until unlock, or draining only explicit user locks cannot guarantee preservation across sleep/OS lock, quit or process death. A main document token cannot restore revoked key authority.

`test/native/audioServiceV2.test.ts` now demonstrates this boundary with the actual native test-hook input, real encrypted journal and actual security lock. Lock occurs inside the successful native injection response, before the next polling continuation. The journal retains its encrypted context but zero packets; the stopped producer still leases the exact two unacknowledged packets; locked recovery returns no context; after unlock the journal remains interrupted; replacing the terminated native service has an empty input. This is an expected limitation assertion, **not a successful production recording test**. Test data is isolated TEMP data and virtual MIDI, not physical hardware evidence.

## Existing-contract disposition

There is no demonstrated existing-contract route that simultaneously preserves every accepted native packet, denies ordinary access immediately on lock, forbids post-revocation MIDI sealing, retains no native keys/plaintext disk, and allows native process termination. Do not expose recording or silently extend the audio writer's borrowed-key exception. No production behavior is changed by this checkpoint.

Logout/ordinary quit may eventually use a bounded pre-revocation drain, but the current paths are not suitable unchanged: document lifetime is invalidated before drain, audio stop swallows failures/timeouts, and quit proceeds in `finally`. A future MIDI termination barrier must freeze the original recording owner, exclude starts, preserve only its original scope, prove fsync before ACK, and refuse ordinary exit/profile switching on unresolved native backlog. A racing synchronous security lock still needs its separately resolved policy. Never reuse live editor authority after invalidation or let a shutdown exception lose data.

## Decision requiring owner review

Needs owner: a **contract-changing** remedy for the demonstrated lock boundary. No approval is inferred. A proposal for durable encrypted ingress before lock would introduce a new producer/broker/security lifetime and must satisfy the architecture-governance rule (demonstrated limitation, measurable benefit, explicit approval before implementation). Merely retaining native RAM cannot meet the durable recovery requirement. Delaying lock, keeping an app/project key after revocation, weakening the acceptance to permit silent lost packets, or sending plaintext to disk are not authorized remedies. This brief does not choose a cryptosystem or begin such architecture.

Required benefit/evidence for any approved remedy: exact recovery of all accepted pre-lock packets and correct interrupted status across lock/suspend/logout/quit/service death, zero protected plaintext in TEMP/profile/cache, immediate ordinary-access denial, no foreign-profile output, no stale adoption, bounded callback/control work and unchanged video-only zero-audio behavior. Security and recovery review must precede exposure. The original D3/D3a acceptance remains intact, including armed/model/tempo authority, native loop/locate mapping, overdub/punch/loop preservation, explicit recovery/placement, one undo, unknown data, SysEx handling and protected save/reopen. Continue independent editor work while this production gate remains open.

## Independent review

A read-only independent Codex review inspected security lock, MIDI capture/store, audio service teardown, document lifetime and logout/quit ordering. It found the same critical lock/data-loss conflict and no safe current-contract production route. It explicitly rejected treating the audio flush exception or current finally-quit semantics as MIDI authorization. The reviewer did not run tests; execution evidence belongs to the D3j report.
