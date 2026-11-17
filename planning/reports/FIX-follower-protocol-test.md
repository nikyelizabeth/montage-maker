# FIX-follower-protocol-test
Agent: Claude
Result: done

- followerWire.test.ts was already relative (`PROTOCOL_VERSION >= FOLLOWER_TARGETS_PROTOCOL`, fixed in 45212673e); re-ran followerWire + stripDeEsser: 10/10 pass.
- Remaining pins of the latest protocol number found and made relative (test only, no product code):
  - test/audioProtocolV2.test.ts: `PROTOCOL_VERSION === 35` -> `>= 35`; `negotiateVersion(36) === 35` -> `negotiateVersion(PROTOCOL_VERSION + 1) === PROTOCOL_VERSION`.
  - test/automationWire.test.ts:78: `PROTOCOL_VERSION === 35` -> `>= 35`.
- Per-feature minimums (`requiredVersion(...) === 35` etc.) are kept: those are the intended contract.
- Full `npm test`: tests 5476, pass 5468, fail 0, skipped 8.
