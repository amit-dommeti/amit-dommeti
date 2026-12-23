# Running the portfolio

The [portfolio](portfolio/) directory is the static site. Its six examples run in the browser using the project modules checked into [lib](portfolio/lib/). You can run the examples and tests from this repository alone.

## Preview and verify

From the repository root, use Node.js 22 or newer for the tests and Python 3 for a local HTTP server.

```sh
node --test
python3 -m http.server 8080 --bind 127.0.0.1 --directory portfolio
```

Open [the local portfolio](http://127.0.0.1:8080/). Use HTTP so the browser can load ES modules. For static hosting, publish the contents of `portfolio/`, including `.nojekyll`, and serve `.mjs` as JavaScript.

## What the examples verify

The [scenario tests](tests/portfolio.test.mjs) exercise the same calculations used on the page.

| Project | Input | Expected result |
| --- | --- | --- |
| Settle | Run both loops through the local classifier and musical templates. Play the same four pads over each. | Three strong matches unlock F♯ minor or D minor. A held pitch keeps its original mapping. |
| Fintech AI Native PM Guide | Change the cutoff on 100 fictional support messages | At 80, four messages go to the wrong team. At 92, none do and review takes 88 minutes. At 99, review exceeds the 90-minute budget. |
| Roomedit | Mix four chairs with four lamps | All 16 pairings use the same product IDs in the preview and the list. One swap can bring the reading nook under budget. |
| Motorlist | Add fees to the fictional blue RAV4 | The top rating holds through $680. A $1,000 fee requires a $320 reduction to regain it. |
| Relationship Copilot | Address Maya as Ari and leave a day blank | Correcting the greeting clears one warning. Supplying a day clears the other. |
| Idea-to-App | Include deposits and proposal sharing | The pilot moves to day nine. Deferring either feature restores day seven. |

These checks cover the published examples. Browser playback, layout and links need a separate preview.

## Refresh the shared code

Keep the source repositories `fintech-ai-native-pm-guide`, `roomedit`, `motorlist`, `settle`, `relationship-copilot` and `idea-to-app-agent` alongside this repository. Install Motorlist’s locked dependencies, including development packages, before syncing.

```sh
npm ci --prefix ../motorlist
node scripts/sync-projects.mjs
node --test
```

The [sync script](scripts/sync-projects.mjs) overwrites an explicit list of public modules and assets. It renders Motorlist’s React vehicle illustration to SVG once, keeping React out of the portfolio runtime. Make shared logic changes in the source project first. Review the resulting diff, including fixture data and licenses, before publishing.

## Sharing preview

Open [card.html](portfolio/card.html) in the local preview to inspect the social card. After a visual change, capture its 1200 × 630 area into `portfolio/assets/portfolio.jpg`. That image is used for link previews. Copying a project link includes its public section name only, so any draft in the editor stays in the browser.
