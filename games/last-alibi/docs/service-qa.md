# Multiplayer service checks

**320 complete games passed** in a local run of the production service against an in-memory SQLite adapter. Four rooms ran concurrently with separate synthetic devices and a shared database. The adapter held simultaneous reads at one revision so the real service had to reconcile competing writes. The test used the production shuffle and all eight combinations of Vigilante, Tracker and role reveal. Each table size from 5 through 14 played 32 games.

## Results

| Check | Recorded sample |
| --- | ---: |
| Player seats across all games | 3,040 |
| Simulated moves, including private role acknowledgments | 22,584 |
| Night phases | 1,129 |
| Voting phases, including 471 runoffs | 1,477 |
| Duplicate deliveries checked | 4,042 |
| Rejected late actions from previous turns | 2,926 |
| Rejected retries after five subsequent changes in the same turn | 152 |
| Player response payloads checked for role and action visibility | 53,084 |
| Player seat replacements | 320 |
| Host transfers | 80 |
| Successful resets with the same seats | 320 |
| New deals after reset | 107 |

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
