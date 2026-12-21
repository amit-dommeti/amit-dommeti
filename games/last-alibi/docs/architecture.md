# How a private choice reaches the table

**A room code lets someone ask to join.** A separate random key restores their seat. Each phone keeps its key in browser storage and sends it in the body of a same-origin request. The shared link contains only the room code. A player cannot recover a seat by guessing a name.

## Who sees what

```mermaid
flowchart TD
    H["Narrator phone"] --> R["Room service"]
    P["Player phones"] --> R
    R --> A{"Valid seat and turn?"}
    A -->|No| E["Reject or refresh"]
    A -->|Yes| G["Apply game rules"]
    G --> C{"Room revision unchanged?"}
    C -->|No| R
    C -->|Yes| D[("Stored room")]
    D --> V["Build a view for this seat"]
    V -->|Player| S["Own card and permitted clues"]
    V -->|Host| F["All cards and submissions"]
```

The hosted game uses a Worker and D1. A command loads one room, applies the rules in memory and conditionally updates its row. Simultaneous votes retry against the latest state. Reading the room only authenticates the seat and builds the view. The [service](../game/service.mjs) hashes device keys and short-lived transfer tickets before storing them.

A seat can revise a private choice until the narrator closes the turn, except for an investigation that already returned an answer. Recent request IDs make retries safe. A second check compares the incoming revision with the last choice **by that seat**. If two different players vote at once both can count. An old retry from the same player cannot undo a newer vote.

[The rules engine](../game/engine.mjs) returns an explicit set of fields per viewer. A living Mafia player sees their crew’s night picks. The Cop and Tracker get separate reports. The narrator sees all cards and submitted choices. A Villager’s hunch stays on their device. At the end, everyone sees the cast.

## What the narrator controls

```mermaid
flowchart TD
    L["Lobby"] -->|Deal| R["Private reveal"]
    R --> N["Night choices"]
    N --> S["Narrator previews story"]
    S -->|Manual reveal| M{"Winner after night?"}
    M -->|Yes| F["Final reveal"]
    M -->|No| D["Face-to-face discussion"]
    D --> V["Private vote"]
    V -->|Tie| T["One runoff"]
    T --> B{"Winner or draw?"}
    V -->|No tie| B
    B -->|No| N
    B -->|Yes| F
    F -->|Rematch| L
```

The Cop gets a private Mafia or Not Mafia result at confirmation. The server rejects a second investigation that night. Attacks and saves resolve together. In a narrated game, the host previews a copy of the outcome while player phones retain the previous roster, previous history and no winner. The 60-second story clock never publishes the result. The host explicitly releases it. Solo practice goes straight to the result. The optional discussion timer never advances the game. A missing submission requires the narrator to confirm an early close. The [rule book](../RULEBOOK.md) covers the tie, protection and draw rules.

## When reception fails

The [client](../game/client.js) refreshes visible rooms about every two seconds. It reconnects on focus and retries failed requests with backoff. A replacement phone can scan a one-use QR issued by the narrator. Once claimed, the previous key stops working. The code expires in two minutes.

Shared-phone play and [solo practice](../game/bots.mjs) use the same rules locally in the current tab. The shared-phone PIN discourages accidental peeks. The tab holds the full game, so use separate devices when players should be unable to inspect other seats. A live room cannot switch to a local game mid-round.

**Verification** · [Playtest report](qa.md) · [Service simulations](service-qa.md) · [Concurrent room tests](../tests/api.test.mjs)
