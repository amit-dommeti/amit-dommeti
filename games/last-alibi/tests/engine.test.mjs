import test from "node:test";
import assert from "node:assert/strict";
import { apply, counts, createGame, targets, view } from "../game/engine.mjs";

const host = (g, type, data = {}) => apply(g, "host", { type, ...data });
const pick = (g, id, target) => apply(g, id, { type: "pick", target });
const advance = (g, force = false) => host(g, "advance", { force });
const ids = (g, role) =>
  g.players.filter((p) => p.role === role).map((p) => p.id);
const player = (g, role) => ids(g, role)[0];
const out = (g) => g.players.filter((p) => !p.alive).map((p) => p.id);
const as = (g, id) => view(g, id).me;

function lobby(n, options = {}) {
  const g = createGame();
  host(g, "options", options);
  for (let i = 0; i < n; i++)
    host(g, "add", { id: "p" + i, name: "Guest " + i });
  return g;
}

function night(n = 7, options = { vigilante: true }) {
  const g = lobby(n, options);
  apply(g, "host", { type: "deal" }, () => 0.999);
  for (const { id } of g.players) apply(g, id, { type: "ready" });
  advance(g);
  return g;
}

function unchanged(g, invalid) {
  const before = structuredClone(g);
  assert.throws(invalid, Error);
  assert.deepEqual(g, before);
}

function passRest(g) {
  for (const id of view(g, "host").progress.waiting) pick(g, id, null);
  advance(g);
}

test("one Cop, one Doctor and a complete deck for every supported table", () => {
  assert.deepEqual(counts(0), counts(5));
  assert.deepEqual(counts(4, { vigilante: true }), counts(5));
  for (let n = 5; n <= 14; n++) {
    for (const vigilante of [true, false])
      for (const tracker of [true, false]) {
        const g = lobby(n, { vigilante, tracker });
        host(g, "deal"); // use the real shuffle
        const expected = counts(n, g.options);
        assert.equal(expected.cop, 1);
        assert.equal(expected.doctor, 1);
        assert.equal(expected.mafia, Math.floor((n + 1) / 4));
        assert.equal(expected.vigilante, Number(vigilante && n >= 7));
        assert.equal(expected.tracker, Number(tracker && n >= 9));
        assert.ok(expected.villager >= 2);
        for (const [role, count] of Object.entries(expected)) {
          assert.equal(ids(g, role).length, count);
        }
      }
  }
});

test("lobby changes and bad commands fail atomically", () => {
  const g = lobby(4);
  const add = (id, name) => () => host(g, "add", { id, name });
  for (const attempt of [
    () => host(g, "deal"),
    add("p1", "Duplicate ID"),
    add("host", "Reserved ID"),
    add("p5", "  gUeSt    1  "),
    add("p5", "   "),
    add("p5", "a".repeat(33)),
    () => host(g, "options", { vigilante: true, revealDead: 1 }),
    () => host(g, "options", { revealDead: false, tracker: "yes" }),
    () => apply(g, "p0", { type: "options", vigilante: true }),
    () => apply(g, "p0", { type: "add", id: "p9", name: "Guest" }),
    () => advance(g, true),
  ])
    unchanged(g, attempt);
  add("p5", "Jóse")();
  unchanged(g, add("p6", "Jo\u0301se"));
  unchanged(g, () => apply(g, "host", { type: "deal" }, () => 1));
  host(g, "remove", { id: "p5" });
  assert.throws(() => view(g, "p5"));
  unchanged(g, () => host(g, "remove", { id: "p5" }));
  const full = lobby(14);
  unchanged(full, () => host(full, "add", { id: "p14", name: "Extra" }));
});

test("only the host can advance and only force=true may skip a missing phone", () => {
  const g = lobby(5);
  host(g, "deal");
  assert.equal(g.turn, 1);
  apply(g, "p1", { type: "ready" });
  apply(g, "p1", { type: "ready" });
  assert.equal(view(g, "host").progress.done, 1);
  assert.equal(as(g, "p1").ready, true);
  unchanged(g, () => apply(g, "p1", { type: "advance", force: true }));
  unchanged(g, () => advance(g));
  unchanged(g, () => advance(g, "true"));
  unchanged(g, () => host(g, "remove", { id: "p1" }));
  unchanged(g, () => host(g, "deal"));
  unchanged(g, () => pick(g, "p1", null));
  advance(g, true);
  assert.equal(g.round, 1);
  assert.equal(g.turn, 2);
  unchanged(g, () => apply(g, "p1", { type: "ready" }));
  unchanged(g, () => advance(g));
  advance(g, true);
  assert.equal(g.phase, "day");
  unchanged(g, () => pick(g, "p1", null));
  advance(g);
  assert.equal(g.phase, "vote");
  unchanged(g, () => advance(g));
  passRest(g);
  assert.equal(g.phase, "night");
  assert.equal(g.round, 2);
  assert.equal(g.turn, 5);
});

test("hidden views, submitted picks and nested objects stay isolated", () => {
  const g = night();
  const [a, b] = ids(g, "mafia");
  const cop = player(g, "cop"),
    doc = player(g, "doctor"),
    v = player(g, "villager");
  const before = view(g, v);
  pick(g, a, doc);
  pick(g, cop, a);
  pick(g, doc, doc);
  assert.deepEqual(view(g, v), before);
  assert.deepEqual(as(g, b).teamPicks, [{ id: a, target: doc }]);
  assert.deepEqual(as(g, a).teamPicks, []);
  assert.deepEqual(as(g, cop).teamPicks, []);
  assert.deepEqual(as(g, b).allies, [a]);
  assert.equal(view(g, "host").actions.length, 3);
  assert.equal(view(g, "host").progress.done, 3);
  pick(g, a, v);
  assert.equal(view(g, "host").progress.done, 3);
  assert.deepEqual(as(g, b).teamPicks, [{ id: a, target: v }]);
  const saved = structuredClone(g);
  const clone = view(g, b);
  clone.players.length = 0;
  clone.options.revealDead = false;
  clone.log.push("Injected");
  clone.me.teamPicks[0].target = b;
  assert.deepEqual(g, saved);
  passRest(g);
  const result = as(g, cop);
  assert.deepEqual(result.intel, [{ round: 1, target: a, mafia: true }]);
  result.intel[0].mafia = false;
  assert.equal(as(g, cop).intel[0].mafia, true);
  assert.deepEqual(out(g), [v]);
  assert.equal(view(g, doc).players.find((p) => p.id === v).role, "villager");
  assert.deepEqual(as(g, b).teamPicks, []);
  advance(g);
  pick(g, a, b);
  assert.deepEqual(as(g, b).teamPicks, []);
  assert.deepEqual(view(g, "host").actions, [{ id: a, target: b }]);
  unchanged(g, () => pick(g, v, null));
  unchanged(g, () => pick(g, a, v));
});

test("invalid actions, including self-votes, never overwrite a previous choice", () => {
  const g = night();
  const [a, b] = ids(g, "mafia");
  for (const { id, role } of g.players) {
    if (role !== "doctor") unchanged(g, () => pick(g, id, id));
    unchanged(g, () => pick(g, id, "absent"));
    unchanged(g, () => pick(g, id, undefined));
    unchanged(g, () => pick(g, id, { id: a }));
  }
  const villager = player(g, "villager");
  assert.deepEqual(targets(g, villager), []);
  assert.equal(as(g, villager).canAct, false);
  unchanged(g, () => pick(g, villager, a));
  pick(g, villager, null);
  assert.equal(as(g, villager).submitted, true);
  pick(g, a, villager);
  unchanged(g, () => pick(g, a, b));
  pick(g, a, null);
  passRest(g);
  advance(g);
  for (const { id } of g.players) unchanged(g, () => pick(g, id, id));
});

test("doctor can save self, cancels both hits and must change patients or pass", () => {
  const g = night();
  const [a, b] = ids(g, "mafia");
  const doc = player(g, "doctor"),
    vig = player(g, "vigilante");
  for (const id of [a, b, vig, doc]) pick(g, id, doc);
  passRest(g);
  assert.deepEqual(out(g), []);
  assert.equal(as(g, vig).spent, true);
  assert.doesNotMatch(
    g.log.join(" "),
    /Guest|Doctor|Vigilante|save|heal|shot/i,
  );
  advance(g);
  passRest(g);
  unchanged(g, () => pick(g, doc, doc));
  unchanged(g, () => pick(g, vig, doc));
  assert.equal(as(g, vig).canAct, false);
  passRest(g);
  advance(g);
  passRest(g);
  assert.ok(targets(g, doc).includes(doc));
  pick(g, doc, doc);
});

test("last actions count even when the actor is eliminated", () => {
  const g = night(7, { vigilante: true, revealDead: false });
  const [a, b] = ids(g, "mafia");
  const cop = player(g, "cop"),
    vig = player(g, "vigilante");
  pick(g, a, vig);
  pick(g, b, vig);
  pick(g, vig, cop);
  pick(g, cop, a);
  passRest(g);
  assert.equal(out(g).length, 2);
  assert.equal(as(g, vig).spent, true);
  assert.deepEqual(as(g, cop).intel, [{ round: 1, target: a, mafia: true }]);
  const ordinary = view(g, player(g, "villager"));
  assert.ok(
    ordinary.players.filter((p) => !p.alive).every((p) => !("role" in p)),
  );
  assert.doesNotMatch(ordinary.log.join(" "), /Vigilante|Cop/i);
  assert.deepEqual(targets(g, cop), []);
  advance(g);
  assert.equal(view(g, "host").progress.total, 5);
  unchanged(g, () => pick(g, cop, a));
});

test("tied mafia picks cause no attack, a tied day opens only one restricted runoff", () => {
  const g = night();
  const [a, b] = ids(g, "mafia");
  const [x, y] = ids(g, "villager");
  pick(g, a, x);
  pick(g, b, y);
  passRest(g);
  assert.deepEqual(out(g), []);
  advance(g);
  pick(g, x, a);
  pick(g, y, b);
  const turn = g.turn;
  passRest(g);
  assert.equal(g.turn, turn + 1);
  assert.deepEqual(g.runoff, [a, b]);
  assert.deepEqual(targets(g, a), [b]);
  assert.deepEqual(targets(g, y), [a, b]);
  unchanged(g, () => pick(g, a, x));
  pick(g, x, a);
  pick(g, y, b);
  passRest(g);
  assert.equal(g.round, 2);
  assert.equal(g.phase, "night");
  assert.deepEqual(g.runoff, []);
  assert.deepEqual(out(g), []);
});

test("dead Mafia cannot see living team picks, even with hidden deaths enabled", () => {
  const g = night(7, { revealDead: false });
  const [a, b] = ids(g, "mafia");
  passRest(g);
  advance(g);
  pick(g, b, a);
  passRest(g);
  pick(g, b, player(g, "doctor"));
  assert.deepEqual(as(g, a).teamPicks, []);
  assert.deepEqual(out(g), [a]);
  assert.deepEqual(as(g, a).targets, []);
});

test("town victory, mafia parity and rematch erase all secret state", () => {
  for (const role of ["town", "mafia"]) {
    const g = night(5, { revealDead: false, vigilante: true });
    const mafia = player(g, "mafia"),
      cop = player(g, "cop");
    const [x, y] = ids(g, "villager");
    pick(g, mafia, x);
    pick(g, cop, mafia);
    passRest(g);
    advance(g);
    pick(g, cop, role === "town" ? mafia : y);
    passRest(g);
    if (role === "mafia") {
      pick(g, mafia, cop);
      passRest(g);
    }
    assert.equal(g.phase, "ended");
    assert.equal(g.winner, role);
    assert.ok(view(g, x).players.every((p) => p.role));
    unchanged(g, () => advance(g, true));
    const turn = g.turn;
    host(g, "rematch");
    assert.deepEqual(g, {
      ...lobby(5, { revealDead: false, vigilante: true }),
      turn: turn + 1,
    });
  }
});

test("three full quiet rounds draw, with the streak reset on a night loss", () => {
  const g = night(5);
  for (let round = 1; round <= 6; round++) {
    assert.equal(g.round, round);
    if (round === 3) pick(g, player(g, "mafia"), player(g, "doctor"));
    passRest(g);
    assert.equal(g.phase, "day");
    advance(g);
    passRest(g);
  }
  assert.equal(g.winner, "draw");
  assert.equal(g.phase, "ended");
});

test("all 3,125 legal first ballots at a five-player table resolve by plurality", () => {
  const state = night(5);
  passRest(state);
  advance(state);
  const seats = state.players.map((p) => p.id);
  for (let mask = 0; mask < 3125; mask++) {
    const g = structuredClone(state);
    const totals = Array(5).fill(0);
    for (let i = 0; i < 5; i++) {
      // Selecting the voter’s own index denotes an abstention.
      const n = Math.floor(mask / 5 ** i) % 5;
      if (n !== i) totals[n]++;
      pick(g, seats[i], n === i ? null : seats[n]);
    }
    advance(g);
    const top = Math.max(...totals);
    const tied = seats.filter((_, i) => top && totals[i] === top);
    assert.deepEqual(out(g), tied.length === 1 ? tied : []);
    assert.deepEqual(g.runoff, tied.length > 1 ? tied : []);
  }
});

test("all 14,112 seven-player opening nights resolve independently of protection, inspection and shot order", () => {
  const state = night(7);
  const [a, b] = ids(state, "mafia");
  const cop = player(state, "cop");
  const doctor = player(state, "doctor");
  const vigilante = player(state, "vigilante");
  const seats = state.players.map((p) => p.id);
  const mafiaChoices = [null, ...seats.filter((id) => id !== a && id !== b)];
  const doctorChoices = [null, ...seats];
  const vigChoices = [null, ...seats.filter((id) => id !== vigilante)];
  const copChoices = [null, ...seats.filter((id) => id !== cop)];
  for (const id of ids(state, "villager")) pick(state, id, null);
  let cases = 0;
  for (const one of mafiaChoices)
    for (const two of mafiaChoices)
      for (const protect of doctorChoices)
        for (const shoot of vigChoices)
          for (const inspect of copChoices) {
            const g = structuredClone(state);
            const inputs = [
              [a, one],
              [doctor, protect],
              [cop, inspect],
              [vigilante, shoot],
              [b, two],
            ];
            if (cases % 2) inputs.reverse();
            for (const [id, target] of inputs) pick(g, id, target);
            advance(g);
            const mark = one && two && one !== two ? null : one || two;
            const expected = seats.filter(
              (id) => id !== protect && (id === mark || id === shoot),
            );
            assert.deepEqual(out(g), expected);
            assert.equal(as(g, vigilante).spent, Boolean(shoot));
            assert.deepEqual(
              as(g, cop).intel,
              inspect
                ? [
                    {
                      round: 1,
                      target: inspect,
                      mafia: inspect === a || inspect === b,
                    },
                  ]
                : [],
            );
            assert.equal(g.phase, "day");
            assert.deepEqual(view(g, "host").actions, []);
            cases++;
          }
  assert.equal(cases, 14112);
});

test("the Doctor can protect someone else on the night the Doctor is eliminated", () => {
  const g = night();
  const doctor = player(g, "doctor"),
    cop = player(g, "cop");
  pick(g, doctor, cop);
  pick(g, player(g, "mafia"), doctor);
  pick(g, player(g, "vigilante"), cop);
  passRest(g);
  assert.deepEqual(out(g), [doctor]);
});

test("the Vigilante can take the last Mafia down during a simultaneous attack", () => {
  const g = night();
  const [a, b] = ids(g, "mafia");
  const v = player(g, "vigilante");
  passRest(g);
  advance(g);
  pick(g, v, b);
  passRest(g);
  pick(g, a, v);
  pick(g, v, a);
  passRest(g);
  assert.equal(g.winner, "town");
  assert.deepEqual(out(g).sort(), [a, b, v].sort());
  assert.equal(g.round, 2);
});

test("Tracker sees final activity only at dawn, even on an unsuccessful action", () => {
  const options = { tracker: true, vigilante: true, revealDead: false };
  const g = night(9, options);
  const watcher = player(g, "tracker");
  const [a, b] = ids(g, "mafia");
  const [x, y] = ids(g, "villager");
  const doctor = player(g, "doctor");
  const vig = player(g, "vigilante");
  const cop = player(g, "cop");
  assert.equal(targets(g, watcher).length, 8);
  unchanged(g, () => pick(g, watcher, watcher));
  const trials = [
    [
      a,
      true,
      [
        [a, x],
        [b, y],
      ],
    ],
    [
      vig,
      true,
      [
        [vig, x],
        [doctor, x],
      ],
    ],
    [
      cop,
      true,
      [
        [a, cop],
        [cop, a],
      ],
    ],
    [
      doctor,
      false,
      [
        [doctor, x],
        [doctor, null],
      ],
    ],
    [x, false, [[x, null]]],
    [b, false, [[a, watcher]]],
  ];
  const history = [];
  for (const [target, active, moves] of trials) {
    pick(g, watcher, target);
    for (const [id, choice] of moves) pick(g, id, choice);
    assert.deepEqual(as(g, watcher).traces, history);
    advance(g, true);
    history.push({ round: history.length + 1, target, active });
    const result = as(g, watcher);
    assert.deepEqual(result.traces, history);
    result.traces.at(-1).active = !active;
    assert.deepEqual(as(g, watcher).traces, history);
    assert.ok(!JSON.stringify(view(g, "host")).includes("traces"));
    for (const p of g.players) {
      if (p.id !== watcher) assert.deepEqual(as(g, p.id).traces, []);
      assert.ok(view(g, p.id).players.every((other) => !("traces" in other)));
    }
    assert.doesNotMatch(g.log.join(" "), /Tracker|active|trace/i);
    if (target !== b) {
      advance(g);
      passRest(g);
    }
  }
  assert.ok(out(g).includes(watcher));
  host(g, "rematch");
  assert.deepEqual(g.options, options);
  assert.deepEqual(as(g, watcher).traces, []);
  host(g, "remove", { id: x });
  assert.equal(view(g, "host").counts.tracker, 0);
  assert.equal(view(g, "host").counts.vigilante, 1);
  host(g, "deal");
  assert.equal(ids(g, "tracker").length, 0);
});

test("a passing Tracker has no observation and old save files still resume", () => {
  const g = night(9, { tracker: true });
  const watcher = player(g, "tracker");
  passRest(g);
  assert.deepEqual(as(g, watcher).traces, []);
  const old = night(9);
  delete old.options.tracker;
  for (const p of old.players) delete p.traces;
  assert.equal(view(old, "host").options.tracker, false);
  assert.deepEqual(as(old, "p1").traces, []);
  passRest(old);
  host(old, "rematch");
  assert.equal(old.options.tracker, false);
});

test("only the Cop gets a binary answer upon confirmation, and never another name that night", () => {
  for (const role of ["mafia", "doctor", "villager", "vigilante", "tracker"]) {
    const g = night(9, { vigilante: true, tracker: true });
    const c = player(g, "cop"),
      target = player(g, role),
      other = player(g, role === "mafia" ? "doctor" : "mafia");
    const before = view(g, other);
    pick(g, c, null);
    assert.deepEqual(as(g, c).intel, []);
    pick(g, c, target);
    const answer = [{ round: 1, target, mafia: role === "mafia" }];
    assert.deepEqual(as(g, c).intel, answer);
    assert.equal(
      view(g, c).players.find((x) => x.id === target).role,
      undefined,
    );
    assert.deepEqual(view(g, other), before);
    unchanged(g, () => pick(g, c, other));
    unchanged(g, () => pick(g, c, null));
    pick(g, c, target);
    assert.deepEqual(as(g, c).intel, answer);
    host(g, "advance", { narrate: true, force: true });
    assert.deepEqual(as(g, c).intel, answer);
    advance(g);
    assert.deepEqual(as(g, c).intel, answer);
  }
});
test("a closed night stays sealed until the narrator releases its story, even after reload", () => {
  for (const revealDead of [false, true]) {
    const g = night(9, { vigilante: true, tracker: true, revealDead });
    const [victim, second] = ids(g, "villager"),
      mafia = ids(g, "mafia"),
      tracker = player(g, "tracker");
    for (const id of mafia) pick(g, id, victim);
    pick(g, player(g, "vigilante"), second);
    pick(g, tracker, mafia[0]);
    for (const id of view(g, "host").progress.waiting) pick(g, id, null);
    const before = structuredClone(g);
    host(g, "advance", { narrate: true });
    const privateReport = view(g, "host").story;
    assert.match(privateReport.news, /were eliminated/);
    assert.ok(Number.isFinite(privateReport.startedAt));
    g.story.startedAt -= 125000;
    const restored = JSON.parse(JSON.stringify(g));
    for (const { id } of g.players) {
      const p = view(restored, id);
      assert.equal(p.phase, "story");
      assert.equal(p.story, undefined);
      assert.equal(p.winner, null);
      assert.deepEqual(p.log, before.log);
      assert.deepEqual(p.players, view(before, id).players);
      assert.deepEqual(p.me.traces, []);
      assert.equal(p.me.submitted, false);
      assert.equal(p.me.target, null);
      unchanged(restored, () => pick(restored, id, null));
      unchanged(restored, () => apply(restored, id, { type: "advance" }));
    }
    advance(restored);
    assert.equal(restored.phase, "day");
    assert.deepEqual(new Set(out(restored)), new Set([victim, second]));
    assert.equal(view(restored, "host").story, undefined);
    assert.ok(restored.log.at(-1).endsWith(privateReport.news));
    assert.equal(as(restored, tracker).traces.length, 1);
  }
});
test("the final attack cannot spoil a win during the story", () => {
  const g = night(5, {}),
    m = player(g, "mafia");
  pick(g, m, player(g, "doctor"));
  passRest(g);
  advance(g);
  pick(g, m, player(g, "villager"));
  passRest(g);
  assert.equal(g.phase, "night");
  pick(g, m, player(g, "cop"));
  host(g, "advance", { narrate: true, force: true });
  assert.equal(view(g, m).winner, null);
  const copy = structuredClone(g);
  host(copy, "rematch");
  assert.ok(!copy.story && !view(copy, "host").story);
  advance(g);
  assert.equal(g.winner, "mafia");
});
