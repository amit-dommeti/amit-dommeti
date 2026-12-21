# Five games on the published service

**December 20, 2026** · [Play Last Alibi](https://mafia-last-alibi.amitdommeti.chatgpt.site/) · [Rule book](../RULEBOOK.md)

Five independent agents joined the same live rooms as named players. Each ran a separate client with its own seat key. The host coordinated specific test scenarios. Four more clients joined for the nine-player game. The last two games included a browser controlling a guest and then the narrator.

| Game | Seats | Scenario | Result |
| --- | ---: | --- | --- |
| 1 · Baseline | 5 | Left and rejoined the lobby, resumed a pending night turn, moved the Cop and host to fresh sessions, then forced a tie | Town won the runoff |
| 2 · Updated rules | 5 | Rematched after the release, confirmed a Mafia result, tried a second investigation and reconnected during the story | The result stayed locked. Town won the runoff. |
| 3 · Optional powers | 9 | Enabled Tracker and Vigilante, confirmed a Not Mafia result, waited beyond 60 seconds during the story and played two nights | All nine seats agreed on the Town win |
| 4 · Browser as guest | 6 | Joined by link, closed the tab before confirming the card, reopened it, investigated, refreshed, then closed and reopened the tab again during narration | The same Cop and clue returned. The death stayed hidden until release. Town won. |
| 5 · Browser as host | 5 | Refreshed during both stories, covered the outcome, then revealed a game-ending attack | No early victory message. All five seats agreed on the Mafia win. |

## What mattered at the table

- A missing response could not silently close the turn. A restarted client with the original seat key could return and respond.
- After an accepted submission, a client deliberately discarded its reply. It found the saved choice on reconnect. Retrying the same submission preserved the choice.
- A one-use transfer preserved the Cop’s private result. The old device and the used ticket could no longer claim that seat.
- During narration the clients checked the public roster, log and winner for spoilers. The browser also showed the generic phones-down screen after rejoining. The narrator’s timer was advisory throughout.
- All temporary rooms were closed. Former clients verified they could no longer read those rooms.

## Limits

These were scripted games with synthetic names on the deployed backend. The runs tested reconnecting, replacing a client and reopening a real browser tab. They did not reproduce every cellular handoff or a room of physical iPhones. The outcomes say nothing about game balance with human players.

[Reproducible rules tests](qa.md) · [Local database simulations](service-qa.md) · [Architecture](architecture.md)
