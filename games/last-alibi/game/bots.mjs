// Offline practice only. The production deal uses the engine's secure shuffle.
// Opponent decisions use only information that seat can see, never a host view.
import { apply, createGame, view } from "./engine.mjs";

const names = [
  "Maya",
  "Jules",
  "Priya",
  "Theo",
  "Ren",
  "Omar",
  "Zoe",
  "Ava",
  "Jamal",
  "Inez",
  "Ari",
  "Nico",
  "Kai",
  "Miles",
  "Leo",
  "Sofia",
];

const choose = (list) =>
  list.length ? list[Math.floor(Math.random() * list.length)] : null;

function nightPick({ me, round }) {
  if (!me.canAct) return null;
  const { role, targets, teamPicks, intel, id } = me;
  switch (role) {
    case "mafia": {
      // Match an existing mark. If no one has marked a player, propose one.
      const marks = teamPicks
        .map((p) => p.target)
        .filter((t) => targets.includes(t));
      return choose(marks) ?? choose(targets);
    }
    case "doctor":
      // Legal targets already exclude the previous night's patient.
      if (targets.includes(id) && Math.random() < 0.2) return id;
      return choose(targets);
    case "cop": {
      const unknown = targets.filter(
        (t) => !intel.some((info) => info.target === t),
      );
      return choose(unknown);
    }
    case "tracker": {
      const fresh = targets.filter(
        (t) => !me.traces.some((record) => record.target === t),
      );
      return choose(fresh) ?? choose(targets);
    }
    case "vigilante": {
      // Conserve the one shot early. With only three people left, take the risk.
      const odds = targets.length <= 2 ? 1 : round === 1 ? 0.12 : 0.45;
      return Math.random() < odds ? choose(targets) : null;
    }
    default:
      return null;
  }
}

function votePick({ me }) {
  const { targets, intel, allies } = me;
  // Only the Cop has clues, and only Mafia know teammates' identities.
  const suspects = targets.filter((t) => !allies.includes(t));
  const confirmed = suspects.filter((t) =>
    intel.some((i) => i.target === t && i.mafia),
  );
  if (confirmed.length) return choose(confirmed);
  const unknown = suspects.filter((t) => !intel.some((i) => i.target === t));
  return choose(unknown);
}

export function playBots(game, humanId) {
  const seats = game.players.map(({ id, alive }) => ({ id, alive }));
  if (!seats.some((p) => p.id === humanId))
    throw new Error("Choose a practice seat.");
  for (const { id, alive } of seats) {
    if (!alive || id === humanId) continue;
    const state = view(game, id);
    if (state.phase === "reveal" && !state.me.ready) {
      apply(game, id, { type: "ready" });
    } else if (
      !state.me.submitted &&
      (state.phase === "night" || state.phase === "vote")
    ) {
      const target =
        state.phase === "night" ? nightPick(state) : votePick(state);
      apply(game, id, { type: "pick", target });
    }
  }
  return game;
}

export function createPractice(role) {
  const game = createGame();
  const pool = [...names];
  for (let seat = 0; seat < (role === "tracker" ? 9 : 7); seat++) {
    const name = seat
      ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
      : "You";
    apply(game, "host", { type: "add", id: "p" + seat, name });
  }
  if (role === "tracker" || role === "vigilante")
    apply(game, "host", { type: "options", [role]: true });
  apply(game, "host", { type: "deal" });
  if (role) {
    const swap = game.players.find((p) => p.role === role);
    if (!swap) throw new Error("Choose a playable role.");
    swap.role = game.players[0].role;
    game.players[0].role = role;
  }
  return playBots(game, "p0");
}
