# Mafia playtest report

**10,240 complete simulated games, zero assertion failures.** Seeds 60,000 through 70,239. Each bot chooses from its own view. An independent reference model uses the deal and the submitted commands to predict legal targets, deaths, clues, runoffs and the winner.

## What changed after each action?

| Check | Passing cases | Expected behavior |
| --- | ---: | --- |
| Private player views | 903,981 | Hidden roles, private clues and host controls stay out of unrelated views. Among players, only living Mafia can see allied night choices. |
| Secret submissions | 102,774 | A private action leaves an unrelated player’s entire response unchanged. |
| Immediate Cop results | 19,490 | The Cop gets the target ID and Mafia status immediately. The target sees no change. Night resolution records the clue exactly once. |
| Changed Cop passes | 1,800 | The Cop can replace a pass with an investigation. |
| Blocked Cop edits | 38,980 | After seeing a result, the Cop cannot switch targets or change to a pass. Identical retries still work. |
| Tracker reports | 6,901 | Only the Tracker receives the private activity report. A report never names the destination or role. |
| Storage round trips | 37,820 | Saving and restoring game state as JSON keeps the same player’s confirmation or current choice. |
| Duplicate commands | 80,982 | Retrying an identical action leaves state unchanged. |
| Different arrival order | 9,085 | Replaying final choices in reverse order gives the same result and public log. |
| Missing decisions | 26,562 | Advancing with missing responses requires an explicit host override. |
| Rematches | 10,240 | The roster stays. Old roles, clues, submissions, ally lists and the game log clear. |

The run included 34,561 nights, 2,454 Vigilante shots, 2,484 successful saves, 10,240 runoffs and 2,228 repeated ties. The simulator also rejected 142,680 invalid commands and verified that each left the game unchanged.

The Tracker played in 3,072 games, including 1,536 with a Vigilante. Activity checks included 109 Mafia choices that ended in ties, 5 shots stopped by a Doctor and 556 missing decisions.

## Repeat the run

Use Node.js 22 or newer from the project root.

```sh
DISCUSSION=mixed QA_MD=1 node tests/simulate.mjs 10240 60000
```

A complete 640-seed cycle covers 5–14 seats, every combination of Vigilante, Tracker and elimination reveal settings, random check-ins, missed actions and deliberate all-pass draws. Mixed mode adds Cop claims and Mafia bluffs at selected tables. On a failure, the simulator prints a command to replay that single seed.

These checks exercise the game engine in memory with synthetic players. Database concurrency, real phone reconnections and screen privacy require separate tests. Scripted choices cannot estimate how often real people will win.
