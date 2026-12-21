# Mafia playtest report

**10,240 complete simulated games, zero assertion failures.** Seeds 60,000 through 70,239. Each bot chooses from its own view. An independent reference model uses the deal and the submitted commands to predict legal targets, deaths, clues, runoffs and the winner.

## What changed after each action?

| Check | Passing cases | Expected behavior |
| --- | ---: | --- |
| Private player views | 843,260 | Hidden roles, private clues and host controls stay out of unrelated views. Among players, only living Mafia can see allied night choices. |
| Secret submissions | 86,224 | A private action leaves an unrelated player’s entire response unchanged. |
| Tracker reports | 6,903 | Only the Tracker receives the private activity report. A report never names the destination or role. |
| Storage round trips | 37,795 | Saving and restoring game state as JSON keeps the same player’s confirmation or current choice. |
| Duplicate commands | 63,414 | Retrying an identical action leaves state unchanged. |
| Different arrival order | 9,087 | Replaying final choices in reverse order gives the same result and public log. |
| Missing decisions | 26,548 | Advancing with missing responses requires an explicit host override. |
| Rematches | 10,240 | The roster stays. Old roles, clues, submissions, ally lists and the game log clear. |

The run included 34,563 nights, 2,454 Vigilante shots, 2,486 successful saves, 10,240 runoffs and 2,231 repeated ties. The simulator also rejected 103,694 invalid commands and verified that each left the game unchanged.

The Tracker played in 3,072 games, including 1,536 with a Vigilante. Activity checks included 111 Mafia choices that ended in ties, 5 shots stopped by a Doctor and 558 missing decisions.

## Repeat the run

Use Node.js 22 or newer from the project root.

```sh
DISCUSSION=mixed QA_MD=1 node tests/simulate.mjs 10240 60000
```

A complete 640-seed cycle covers 5–14 seats, every combination of Vigilante, Tracker and elimination reveal settings, random check-ins, missed actions and deliberate all-pass draws. Mixed mode adds Cop claims and Mafia bluffs at selected tables. On a failure, the simulator prints a command to replay that single seed.

These checks exercise the game engine in memory with synthetic players. Database concurrency, real phone reconnections and screen privacy require separate tests. Scripted choices cannot estimate how often real people will win.
