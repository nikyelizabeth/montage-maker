# DAW-E4a-plugin-state-host-and-slot-ui: plugin state control channel, protocol 15, main relay

Agent: claude-opus
Result: partial (follow-up planning/queue/3540a0-DAW-E4a2-plugin-state-ui-and-incheck.md)

Journey: Music Studio plugin settings now survive in the engine (restored before the first audible block, after a crash restart, and in export renders) and main can read them back for saving; not yet user-visible (save refresh call, slot UI, presets UI and help are the follow-up). No journey stage regressed.

Commits: a81403b0 (cp1-2 design + senior-engineer review approve-with-changes, all accepted; native mailbox), 3dbaf56e (cp3a protocol 15), a58516c5 (cp3b main relay), 2a49775d (version pin).

Tests: native pluginHost/Handoff 2/2, plugin engine/slot/instrument/sandbox 10/10 (render() allocations 0), new pluginStateService 1/1 (0.25 via state, byte-identical read-back, render = 0.25 x), pluginStateProtocol 3/3, pluginStateRelay 4/4; full npm test 3983 / 3979 pass / 1 fail (asioDevices version pin 14 -> 15, fixed in 2a49775d, 20/20 after) / 3 skipped; typecheck ok; build:native ok. Full test:native and npm run build are due before the follow-up's last commit.

Full report: planning/reports/DAW-E4a-plugin-state-host-and-slot-ui.md
