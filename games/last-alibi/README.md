# Mafia · Last Alibi

**[Host a game](https://mafia-last-alibi.amitdommeti.chatgpt.site/) · [Play as the Cop](https://mafia-last-alibi.amitdommeti.chatgpt.site/?mode=demo) · [Rule book](RULEBOOK.md) · [Printable narrator script](https://mafia-last-alibi.amitdommeti.chatgpt.site/rulebook.pdf)**

Five to fourteen friends and one narrator. One person shares a QR code. Everyone else chooses a name, reads a private card and tries to get away with a lie.

[![Last Alibi with its red moon, city skyline and buttons for hosting, joining, shared-phone play and practice](docs/images/home.jpg)](https://mafia-last-alibi.amitdommeti.chatgpt.site/)

## Why give a Villager a night turn?

Watch who picks up their phone at night. If only the Mafia, Cop and Doctor do, even a perfectly hidden card gives the game away. So a Villager can tap a suspect too. The guess stays on the device and has no effect on the outcome. At dawn, everyone checks their card. Then the phones go down.

| Narrate | Learn a role | Read a secret card |
| --- | --- | --- |
| ![Night one with the narrator’s read-aloud prompt and progress](docs/images/host.jpg) | ![Illustrated role guide with the Mafia selected](docs/images/roles.jpg) | ![Tracker card explaining exactly what a clue means](docs/images/reveal.jpg) |

## Try it in one minute

[Start a private practice game](https://mafia-last-alibi.amitdommeti.chatgpt.site/?mode=demo) with six bots. Reveal the Cop card. Hide it, begin night, investigate a name and see **Mafia** or **Not Mafia** immediately. Your investigation then locks for the night. Even if you know who the Mafia are, your vote alone may not be enough.

For game night, start a live table. After the night closes, only the narrator sees the outcome. The story clock gives them a minute to deliver the punchline. Everyone else sees the result only when the narrator taps **Reveal to table**. Let friends scan the code or send a link. A separate narrator controls each phase and can inspect every role and submitted choice. **Pass one phone** also works without a connection after the initial load. Pick that mode before dealing and keep the tab open.

## What broke during testing

A delayed retry could overwrite a vote after five newer edits. The room service now checks each seat’s last revision for the current turn. The [regression test](tests/api.test.mjs) and [320 simulated multiplayer games](docs/service-qa.md) cover this and other recovery cases. An independent [10,240-game rules run](docs/qa.md) checked every table size, hidden information, special powers, runoffs and rematches. All counts are synthetic.

[Live playtest](docs/live-playtest.md) · [Design decisions](docs/decisions.md) · [System diagrams](docs/architecture.md) · [Changes](CHANGELOG.md)

## Run locally

Use Node.js 24. From the repository root, run

```sh
cd games/last-alibi
npm ci
npm run dev
```

The development server binds to loopback. Use separate browser profiles to test several seats on one computer. Its [SQLite adapter](server/local.mjs) clears rooms when you restart. The hosted game uses the same [room service](game/service.mjs), [rules](game/engine.mjs) and [phone UI](app/table.jsx) with a Worker and D1. The Vite build alone needs a backend to support live rooms. Use the hosted URL when playing on several phones.

```sh
npm test
npm run build
DISCUSSION=mixed QA_MD=1 node tests/simulate.mjs 10240 60000
node tests/simulate-online.mjs 320
```

The [QR encoder](game/qr.mjs) includes its license. [Display type](public/display-license.txt) and [DM Sans](public/dm-license.txt) are bundled with their licenses. The poster and character portraits were created for this project with generative tools.
