# Multiplayer service checks

**320 complete games passed** in a local run of the production service against an in-memory SQLite adapter. Four rooms ran concurrently with separate synthetic devices and a shared database. The adapter held simultaneous reads at one revision so the real service had to reconcile competing writes. The test used the production shuffle and all eight combinations of Vigilante, Tracker and role reveal. Each table size from 5 through 14 played 32 games.

## Results

| Check | Recorded sample |
| --- | ---: |
| Player seats across all games | 3,040 |
| Initial moves, including private role acknowledgments | 22,349 |
| Night phases | 1,108 |
| Voting phases, including 455 runoffs | 1,448 |
| Duplicate deliveries and repeated choices checked | 4,685 |
| Rejected late actions from previous turns | 2,876 |
| Rejected retries after five subsequent changes in the same turn | 153 |
| Player response payloads checked for role and action visibility | 52,558 |
| Private Cop results confirmed immediately and after dawn | 747 |
| Cop passes changed to investigations | 187 |
| Rejected attempts to change or withdraw a completed investigation | 1,494 |
| Player seat replacements | 320 |
| Host transfers | 80 |
| Successful resets with the same seats | 320 |
| New deals after reset | 107 |

The test checked that the Cop saw the target and only a Mafia or Not Mafia result as soon as the investigation was confirmed. Repeating the same choice preserved the result. Every attempt to switch targets or pass afterward left both the clue and the room revision unchanged. At dawn the result appeared exactly once.

The test also checked that a device from another table could not read a room, that the old phone lost access after a transfer, and that every game ended with the correct winner or draw. It verified that each reset cleared prior votes, investigations, tracking results and role assignments.

## Failure found and fixed

A delayed duplicate could replace a newer choice after its request ID had fallen out of the recent-request list. The service now also checks the revision of the seat’s last choice in that turn. The regression test changes one player’s decision five times, resends the original packet and verifies the latest choice stays intact.

## Run it again

With Node.js 24 or newer, run this from the project root.

```sh
node tests/simulate-online.mjs 320
```

The test prints summary counts as JSON. Deal order and random choices vary between runs. Some tables deliberately split votes or abstain. The resulting win counts cannot establish balance for human players.

This exercise checks the service, game rules and SQL behavior. It does not measure mobile radio drops, production database latency or real camera performance.
