# Task
Status: done
Overlap-ok: yes (manager 2026-11-15; develop red)
Model: sonnet
Agents: claude
Id: FIX-follower-protocol-test
Release: 1.6.12
Lane: A
Size: small
Owns: test/followerWire.test.ts, test/stripDeEsser.test.ts, any other test that pins the current audio protocol number, planning/reports/

## Goal
test/followerWire.test.ts:29 "follower wire (34): â€¦ " fails: 35 !== 34 â€” multiband (3712e) bumped the audio protocol to 35. Tests should assert "a request using feature X needs at least X's minimum protocol" and "the current protocol is >= X", not pin the latest number. Fix followerWire and check every other test that pins the current protocol (grep for the protocol constant / literal 32-35) the same way, so the next native bump does not break them again. Do not change product code. FULL npm test before commit.
