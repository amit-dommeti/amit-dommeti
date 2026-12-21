import test from "node:test";
import assert from "node:assert/strict";
import { apply, createGame, view } from "../game/engine.mjs";
import { createPractice, playBots } from "../game/bots.mjs";

const host = (g, type, opts = {}) => apply(g, "host", { type, ...opts });
const pick = (g, id, target) => apply(g, id, { type: "pick", target });
const submitted = (g, id) => view(g, id).me;

function firstNight() {
  const game = createGame();
  for (let i = 0; i < 7; i++)
    host(game, "add", { id: "p" + i, name: "Player " + i });
  // Identity shuffle for predictable seats. p0 and p1 are Mafia, p2 is the
  // Cop, p3 is the Doctor and p4 to p6 are villagers.
  apply(game, "host", { type: "deal" }, () => 0.999);
  host(game, "advance", { force: true });
  return game;
}

test("a new practice game opens on the player's unconfirmed card", () => {
  const g = createPractice();
  const table = view(g, "host");
  assert.equal(table.phase, "reveal");
  assert.deepEqual(table.options, {
    vigilante: false,
    revealDead: true,
    tracker: false,
  });
  assert.equal(table.players.length, 7);
  assert.equal(table.players[0].name, "You");
  assert.equal(new Set(table.players.map((p) => p.name)).size, 7);
  assert.deepEqual(table.progress, { done: 6, total: 7, waiting: ["p0"] });
  assert.throws(() => playBots(g, "ghost"));
  assert.throws(() => host(g, "advance"));
});

test("Mafia follow a visible partner mark and never revise a submitted decision", () => {
  const g = firstNight();
  pick(g, "p0", "p5");
  playBots(g, "p0");
  assert.equal(submitted(g, "p1").target, "p5");
  assert.equal(submitted(g, "p6").target, null);
  assert.equal(submitted(g, "p6").submitted, true);
  pick(g, "p0", null);
  const prior = structuredClone(g);
  assert.equal(playBots(g, "p0"), g);
  assert.deepEqual(g, prior);
});

test("a Cop follows their private lead, a Doctor changes patients and the human keeps control", () => {
  const g = firstNight();
  pick(g, "p2", "p0");
  pick(g, "p3", "p4");
  for (const id of ["p0", "p1", "p4", "p5", "p6"]) pick(g, id, null);
  host(g, "advance");
  host(g, "advance");
  playBots(g, "p6");
  assert.equal(submitted(g, "p2").target, "p0");
  assert.equal(submitted(g, "p6").submitted, false);
  assert.ok(!submitted(g, "p0").allies.includes(submitted(g, "p0").target));
  // Reset this ballot to passes to keep every role alive for the next night.
  for (const { id } of g.players) pick(g, id, null);
  host(g, "advance");
  playBots(g, "p6");
  assert.notEqual(submitted(g, "p3").target, "p4");
  assert.notEqual(submitted(g, "p2").target, "p0");
  assert.equal(submitted(g, "p0").target, submitted(g, "p1").target);
});

test("the practice table completes 1,000 games including rematches with optional rules", () => {
  const results = { mafia: 0, town: 0, draw: 0 };
  for (let i = 0; i < 1000; i++) {
    const g = createPractice();
    if (i % 2) {
      host(g, "rematch");
      host(g, "options", { vigilante: true, revealDead: i % 4 === 1 });
      host(g, "deal");
    }
    while (g.phase !== "ended") {
      assert.ok(g.turn < 100, "Practice must make progress");
      const turn = g.turn;
      const human = view(g, "p0");
      const alive = human.players.find((p) => p.id === "p0").alive;
      if (i % 3) playBots(g, "p0");
      if (g.phase === "reveal") {
        apply(g, "p0", { type: "ready" });
      } else if (alive && ["vote", "night"].includes(g.phase)) {
        const choices = human.me.targets;
        pick(g, "p0", choices[(turn + i) % (choices.length + 1)] ?? null);
      }
      const before = submitted(g, "p0");
      playBots(g, "p0");
      const after = submitted(g, "p0");
      assert.equal(after.submitted, before.submitted);
      assert.equal(after.target, before.target);
      assert.equal(after.ready, before.ready);
      assert.equal(g.turn, turn);
      assert.equal(view(g, "host").progress.waiting.length, 0);
      host(g, "advance");
      assert.equal(g.turn, turn + 1);
    }
    assert.ok(Object.hasOwn(results, g.winner));
    results[g.winner]++;
    const final = structuredClone(g);
    assert.deepEqual(playBots(g, "p0"), final);
  }
  assert.equal(results.mafia + results.town + results.draw, 1000);
});

test("a nine-seat practice rematch can use both optional roles", () => {
  const g = createPractice();
  host(g, "rematch");
  host(g, "add", { id: "p7", name: "Guest 7" });
  host(g, "add", { id: "p8", name: "Guest 8" });
  host(g, "options", { tracker: true, vigilante: true });
  apply(g, "host", { type: "deal" }, () => 0.999);
  const tracker = g.players.find((p) => p.role === "tracker").id;
  playBots(g, "p0");
  apply(g, "p0", { type: "ready" });
  host(g, "advance");
  pick(g, "p0", null);
  playBots(g, "p0");
  const target = submitted(g, tracker).target;
  assert.ok(submitted(g, tracker).targets.includes(target));
  const moved = submitted(g, target).target !== null;
  host(g, "advance");
  assert.deepEqual(submitted(g, tracker).traces, [
    { round: 1, target, active: moved },
  ]);
});

test("every practice role gets a valid deal and no extra power is added", () => {
  for (const role of [
    "mafia",
    "cop",
    "doctor",
    "vigilante",
    "villager",
    "tracker",
  ]) {
    const game = createPractice(role);
    const { counts, me, players } = view(game, "p0");
    assert.equal(me.role, role);
    assert.equal(players.length, role === "tracker" ? 9 : 7);
    for (const [name, n] of Object.entries(counts))
      assert.equal(game.players.filter((p) => p.role === name).length, n);
    host(game, "advance", { force: true });
    playBots(game, "p0");
    assert.deepEqual(view(game, "host").progress.waiting, ["p0"]);
  }
});
