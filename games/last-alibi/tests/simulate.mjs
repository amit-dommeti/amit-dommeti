// Replayable table tests. Each seat makes decisions using only its own view.
// Usage: node simulate.mjs [games] [first-seed] [engine-file]
// TABLE_STATS=1 shows per-size results. DISCUSSION=on or DISCUSSION=off
// selects one policy. Mixed by default. The results test behavior and do not
// predict human table balance, persuasion or bluffing skill.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const games = Number(process.argv[2] ?? 1280);
const firstSeed = Number(process.argv[3] ?? 10000);
const discussionMode = process.env.DISCUSSION ?? "mixed";
assert.ok(["mixed", "on", "off"].includes(discussionMode));
assert.ok(Number.isSafeInteger(games) && games > 0, "Positive game count required");
assert.ok(Number.isSafeInteger(firstSeed) && firstSeed >= 0, "Nonnegative seed required");
assert.ok(firstSeed + games <= 2 ** 32, "Seeds must be distinct 32-bit integers");
const mod = process.argv[4]
  ? pathToFileURL(process.argv[4]).href
  : new URL("../game/engine.mjs", import.meta.url).href;
const engine = await import(mod);

function randomizer(seed) {
  // Mulberry32 for repeatable test scenarios only. Never used for a real deal.
  let value = seed >>> 0;
  function rng() {
    value = (value + 0x6d2b79f5) >>> 0;
    let mix = Math.imul(value ^ (value >>> 15), 1 | value);
    mix ^= mix + Math.imul(mix ^ (mix >>> 7), 61 | mix);
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  }
  function pick(values) {
    return values[Math.floor(rng() * values.length)];
  }
  function shuffle(values) {
    const copy = [...values];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  return { rng, pick, shuffle };
}

// Independently count plurality ties, including the zero-turnout case.
function leaders(ballots) {
  const totals = new Map();
  for (const id of ballots) {
    if (id) totals.set(id, 1 + (totals.get(id) || 0));
  }
  const top = Math.max(...totals.values());
  return [...totals]
    .filter(([, count]) => count === top)
    .map(([id]) => id)
    .sort();
}

const { apply, createGame, counts, view } = engine;
const metrics = {
  games: 0,
  night: 0,
  ballot: 0,
  runoff: 0,
  doubleTie: 0,
  nightTie: 0,
  noKill: 0,
  saves: 0,
  shots: 0,
  trackerTables: 0,
  trackerAndVigilante: 0,
  traces: 0,
  activeTraces: 0,
  tracedTiedMark: 0,
  tracedBlockedShot: 0,
  tracedMissing: 0,
  tracedLastNight: 0,
  doubleElimination: 0,
  lastClue: 0,
  investigations: 0,
  changedPasses: 0,
  lockedChoices: 0,
  passed: 0,
  missing: 0,
  forced: 0,
  duplicates: 0,
  edits: 0,
  rejected: 0,
  reloaded: 0,
  reordered: 0,
  privateViews: 0,
  rematches: 0,
  hiddenUpdates: 0,
  publicClaims: 0,
  bluffs: 0,
  town: 0,
  mafia: 0,
  draw: 0,
};
const breakdown = new Map();

function reject(game, actor, cmd) {
  const before = JSON.stringify(game);
  assert.throws(() => apply(game, actor, cmd), Error, "An invalid command went through");
  assert.equal(JSON.stringify(game), before, "Rejected command modified the game");
  metrics.rejected++;
}

function sameIds(actual, expected, message) {
  assert.deepEqual([...actual].sort(), [...expected].sort(), message);
}

function rolesFor(size, active, tracking) {
  const mafia = Math.floor((size + 1) / 4);
  const vigilante = Number(active && size >= 7);
  const tracker = Number(tracking && size >= 9);
  return {
    mafia,
    cop: 1,
    doctor: 1,
    vigilante,
    tracker,
    villager: size - mafia - vigilante - tracker - 2,
  };
}

// The reference model predicts targets and outcomes independently using only
// the deal and the commands sent by the simulated phones.
function table(seed) {
  const { rng, pick, shuffle } = randomizer(seed);
  const size = 5 + (seed % 10);
  const vigilante = Boolean(Math.floor(seed / 10) % 2);
  const revealDead = Boolean(Math.floor(seed / 20) % 2);
  const tracker = Boolean(Math.floor(seed / 40) % 2);
  const expected = rolesFor(size, vigilante, tracker);
  const scenario = Math.floor(seed / 80) % 8;
  const silent = scenario === 7;
  const discuss =
    !silent &&
    (discussionMode === "on" || (discussionMode === "mixed" && [1, 2, 4, 5].includes(scenario)));
  const flaky = [1, 4, 6].includes(scenario);
  const quietRate = flaky ? 0.2 : 0;
  const ids = Array.from({ length: size }, (_, i) => "p" + (i + 1));
  const alive = new Set(ids);
  let game = createGame();
  let phase = "lobby",
    round = 0,
    turn = 0,
    idle = 0;
  let nightDeaths = 0,
    shot = false,
    protectedLast = null;
  let runoff = [],
    intel = [],
    traces = [],
    winner = null;
  let claims = [];
  const host = (cmd) => apply(game, "host", cmd, rng);
  host({ type: "options", vigilante, tracker, revealDead });
  for (const id of ids) {
    if (id === "p5") reject(game, "host", { type: "deal" });
    host({ type: "add", id, name: "Guest " + id.slice(1) });
  }
  if (size === 14) reject(game, "host", { type: "add", id: "p15", name: "One more" });
  assert.deepEqual(counts(size, game.options), expected, "Wrong composition");
  reject(game, ids[0], { type: "deal" });
  host({ type: "deal" });
  phase = "reveal";
  turn++;
  const roles = new Map(game.players.map((p) => [p.id, p.role]));
  for (const [role, n] of Object.entries(expected))
    assert.equal([...roles.values()].filter((v) => v === role).length, n, "Deal " + role);
  const copId = ids.find((id) => roles.get(id) === "cop");
  const trackerId = ids.find((id) => roles.get(id) === "tracker");
  if (trackerId) {
    metrics.trackerTables++;
    if (expected.vigilante) metrics.trackerAndVigilante++;
  }
  const isMafia = (id) => roles.get(id) === "mafia";
  const clue = (target) => ({ round, target, mafia: isMafia(target) });
  const livingMafia = () => [...alive].filter(isMafia);
  const otherCurrent = (id) => [...alive].filter((player) => player !== id);
  const expectedTargets = (id) => {
    if (!alive.has(id)) return [];
    if (phase === "vote") return (runoff.length ? runoff : [...alive]).filter((p) => p !== id);
    if (phase !== "night") return [];
    switch (roles.get(id)) {
      case "mafia":
        return [...alive].filter((p) => !isMafia(p));
      case "cop":
      case "tracker":
        return otherCurrent(id);
      case "doctor":
        return [...alive].filter((p) => p !== protectedLast);
      case "vigilante":
        return shot ? [] : otherCurrent(id);
      default:
        return [];
    }
  };

  function inspect(id, submissions) {
    const state = view(game, id);
    const me = state.me;
    metrics.privateViews++;
    assert.equal(state.turn, turn);
    assert.equal(me.id, id);
    assert.equal(me.role, roles.get(id));
    assert.equal(me.spent, roles.get(id) === "vigilante" && shot);
    for (const field of ["progress", "actions", "reasons"])
      assert.ok(state[field] == null, "Host-only state visible: " + field);
    for (const p of state.players) {
      const visible =
        p.id === id ||
        (isMafia(id) && isMafia(p.id)) ||
        (!alive.has(p.id) && revealDead) ||
        phase === "ended";
      if (!visible) assert.ok(!p.role, "Hidden role disclosed");
      else assert.equal(p.role, roles.get(p.id));
      assert.ok(
        !("target" in p || "intel" in p || "submitted" in p || "traces" in p),
        "Private action on roster",
      );
    }
    const allowed = expectedTargets(id);
    sameIds(me.targets, allowed, "Wrong targets for " + me.role + " in " + phase);
    assert.equal(me.canAct, allowed.length > 0, "Unexpected action permission");
    if (id === copId) {
      // The view includes tonight's result as soon as the Cop confirms a
      // name. The durable history gains one entry only when night resolves.
      const current = phase === "night" && submissions.get(id);
      assert.deepEqual(me.intel, current ? [...intel, clue(current)] : intel);
      assert.deepEqual(game.players.find((p) => p.id === id).intel, intel);
    } else assert.equal(me.intel.length, 0, "Private clue leaked");
    if (roles.get(id) === "tracker") assert.deepEqual(me.traces, traces);
    else assert.equal(me.traces.length, 0, "Private activity history leaked");
    if (isMafia(id))
      sameIds(
        me.allies,
        ids.filter((p) => p !== id && isMafia(p)),
      );
    else assert.equal(me.allies.length, 0, "Mafia team leaked");
    const peers =
      phase === "night" && isMafia(id) && alive.has(id)
        ? livingMafia().filter((other) => other !== id && submissions.has(other))
        : [];
    const picks = me.teamPicks ?? [];
    sameIds(
      picks.map((p) => p.id),
      peers,
      "Wrong teammate choice visibility",
    );
    for (const p of picks) assert.equal(p.target, submissions.get(p.id));
    return me;
  }

  // Build a discussion from this seat's information alone. A living Cop can
  // share a positive check. The Mafia may also make a false accusation.
  function speak(id) {
    const { me, players } = view(game, id);
    if (me.role === "cop") {
      return me.intel.find((r) => r.mafia && players.some((p) => p.alive && r.target === p.id))
        ?.target;
    }
    if (me.role === "mafia" && rng() < 0.045) {
      metrics.bluffs++;
      return pick(players.filter((p) => p.alive && !p.role))?.id;
    }
  }

  function inspectHost(sent) {
    const h = view(game, "host");
    assert.equal(h.phase, phase);
    assert.equal(h.turn, turn, "Stale turn");
    assert.equal(h.round, round);
    assert.equal(h.winner, winner);
    sameIds(h.runoff, runoff, "Runoff mismatch");
    assert.deepEqual(h.options, { vigilante, tracker, revealDead });
    assert.equal(h.players.length, size);
    for (const p of h.players) {
      assert.equal(roles.get(p.id), p.role);
      assert.equal(alive.has(p.id), p.alive);
    }
    const actors = ["night", "vote", "reveal"].includes(phase) ? [...alive] : [];
    const waiting = actors.filter((id) => !sent.has(id));
    if (phase === "night" || phase === "vote") {
      sameIds(
        h.actions.map((a) => a.id),
        [...sent.keys()],
        "Host has the wrong submission list",
      );
      for (const action of h.actions) assert.equal(action.target, sent.get(action.id));
    } else assert.equal(h.actions.length, 0);
    assert.equal(h.progress.done, sent.size);
    assert.equal(h.progress.total, actors.length);
    sameIds(h.progress.waiting, waiting, "Incorrect pending seats");
    return waiting.length;
  }

  // Mixed policies. Mafia can coordinate on an ally's existing move, cops
  // favor fresh checks and a vigilante can choose to save the one shot.
  function decide(me) {
    if (phase === "reveal" || silent || !me.canAct || rng() < 0.05) return null;
    if (phase === "night") {
      if (me.role === "mafia") {
        const allied = me.teamPicks.map((p) => p.target).filter(Boolean);
        if (allied.length && rng() < 0.86) return pick(allied);
      }
      if (me.role === "cop" || me.role === "tracker") {
        const previous = me.role === "cop" ? me.intel : me.traces;
        const fresh = me.targets.filter((t) => !previous.some((r) => r.target === t));
        if (fresh.length) return pick(fresh);
      }
      if (me.role === "vigilante" && rng() < (round === 1 ? 0.8 : 0.35)) return null;
    }
    if (phase === "vote") {
      const suspicious = me.intel.filter((r) => r.mafia && me.targets.includes(r.target));
      if (suspicious.length) return pick(suspicious).target;
      if (me.role === "mafia") {
        const enemy = me.targets.filter((t) => !me.allies.includes(t));
        if (enemy.length && rng() < 0.9) return pick(enemy);
      }
      const leads = claims.filter((id) => me.targets.includes(id));
      if (leads.length && rng() < 0.8) return pick(leads);
    }
    return pick(me.targets);
  }

  function checkWin() {
    const count = livingMafia().length;
    if (!count) winner = "town";
    else if (count * 2 >= alive.size) winner = "mafia";
    else if (idle === 3) winner = "draw";
    if (winner) phase = "ended";
    return Boolean(winner);
  }

  function predict(sent) {
    turn++;
    if (phase === "reveal") {
      phase = "night";
      round = 1;
    } else if (phase === "night") {
      metrics.night++;
      const byRole = (role) => sent.get([...alive].find((id) => roles.get(id) === role)) ?? null;
      const doctor = byRole("doctor");
      const inspection = byRole("cop");
      const bullet = byRole("vigilante");
      if (inspection) intel.push(clue(inspection));
      if (bullet) {
        assert.equal(shot, false, "Second vigilante shot");
        shot = true;
        metrics.shots++;
      }
      const gang = leaders(livingMafia().map((p) => sent.get(p)));
      if (gang.length > 1) metrics.nightTie++;
      const watched = byRole("tracker");
      if (watched) {
        // Activity reflects the final choice, regardless of the outcome.
        const active = Boolean(sent.get(watched));
        traces.push({ round, target: watched, active });
        metrics.traces++;
        if (active) metrics.activeTraces++;
        if (!sent.has(watched)) metrics.tracedMissing++;
        if (active && isMafia(watched) && gang.length > 1) metrics.tracedTiedMark++;
        if (active && roles.get(watched) === "vigilante" && bullet === doctor)
          metrics.tracedBlockedShot++;
      }
      const attack = gang.length === 1 ? gang[0] : null;
      const victims = new Set([bullet, attack].filter(Boolean));
      protectedLast = doctor;
      if (victims.delete(doctor)) metrics.saves++;
      for (const p of victims) {
        if (roles.get(p) === "cop" && inspection) metrics.lastClue++;
        if (roles.get(p) === "tracker" && watched) metrics.tracedLastNight++;
        alive.delete(p);
      }
      nightDeaths = victims.size;
      if (!nightDeaths) metrics.noKill++;
      if (nightDeaths === 2) metrics.doubleElimination++;
      if (!checkWin()) phase = "day";
    } else if (phase === "day") {
      phase = "vote";
    } else {
      metrics.ballot++;
      const top = leaders(sent.values());
      if (top.length > 1 && !runoff.length) {
        metrics.runoff++;
        runoff = top;
      } else {
        if (top.length > 1) metrics.doubleTie++;
        if (top.length === 1) alive.delete(top[0]);
        runoff = [];
        idle = nightDeaths || top.length === 1 ? 0 : idle + 1;
        if (!checkWin()) {
          phase = "night";
          round++;
        }
      }
    }
  }

  while (phase !== "ended") {
    assert.ok(turn <= 12 * size + 5, "Possible deadlock");
    const sent = new Map();
    inspectHost(sent);
    if (phase === "day" && discuss) {
      claims = [...alive].map(speak).filter(Boolean);
      metrics.publicClaims += claims.length;
    }
    const replay =
      (phase === "vote" || phase === "night") && rng() < 0.12 ? structuredClone(game) : null;
    if (phase !== "day") {
      if (rng() < 0.15) reject(game, pick(ids), { type: "advance", force: true });
      const dead = ids.filter((id) => !alive.has(id));
      if (dead.length && rng() < 0.23) {
        const id = pick(dead);
        inspect(id, sent);
        reject(game, id, { type: "pick", target: null });
      }
      // A single private action must leave an unrelated phone's entire
      // response identical, including progress, log and role fields.
      let checked = false;
      for (const id of shuffle([...alive])) {
        const me = inspect(id, sent);
        if (rng() < quietRate) {
          metrics.missing++;
          continue;
        }
        const target = decide(me);
        const cmd = phase === "reveal" ? { type: "ready" } : { type: "pick", target };
        let witness, before;
        const copTurn = phase === "night" && id === copId;
        if (!checked || (copTurn && target)) {
          witness = copTurn && target ? target :
            ids.find((p) => p !== id && !(phase === "night" && isMafia(id) && isMafia(p)));
          before = view(game, witness);
        }
        if (!target && phase !== "reveal") metrics.passed++;
        if (phase !== "reveal" && rng() < 0.035) {
          const bad = pick(ids.filter((i) => !me.targets.includes(i))) ?? "ghost";
          reject(game, id, { type: "pick", target: bad });
        }
        if (me.targets.length && rng() < 0.09 && (!copTurn || target)) {
          const previous = target ? null : pick(me.targets);
          apply(game, id, { type: "pick", target: previous });
          if (copTurn) {
            sent.set(id, null);
            const pass = inspect(id, sent);
            assert.ok(pass.submitted && pass.target === null);
            metrics.changedPasses++;
          }
          metrics.edits++;
        }
        apply(game, id, cmd);
        sent.set(id, target);
        if (copTurn) {
          const own = inspect(id, sent);
          assert.equal(own.target, target);
          assert.ok(own.submitted);
          if (target) {
            metrics.investigations++;
            // Both edits would permit scanning multiple people in one night.
            const other = me.targets.find((p) => p !== target);
            assert.ok(other);
            for (const next of [null, other]) {
              reject(game, id, { type: "pick", target: next });
              metrics.lockedChoices++;
            }
          }
        }
        if (rng() < 0.1 || (copTurn && target)) {
          const once = JSON.stringify(game);
          apply(game, id, cmd);
          assert.equal(JSON.stringify(game), once, "A retried command changed state");
          metrics.duplicates++;
        }
        if (witness) {
          assert.deepEqual(view(game, witness), before, "Another phone detected a secret check-in");
          metrics.hiddenUpdates++;
          checked = true;
        }
        if (rng() < 0.06) {
          game = JSON.parse(JSON.stringify(game));
          const restored = inspect(id, sent);
          if (phase === "reveal") assert.ok(restored.ready);
          else {
            assert.equal(restored.submitted, true);
            assert.equal(restored.target, target);
          }
          metrics.reloaded++;
        }
      }
    }
    const waiting = inspectHost(sent);
    if (waiting) {
      reject(game, "host", { type: "advance" });
      metrics.forced++;
    }
    const next = { type: "advance", force: Boolean(waiting) };
    host(next);
    if (replay) {
      for (const [id, target] of [...sent].reverse()) apply(replay, id, { type: "pick", target });
      apply(replay, "host", next);
      // Simultaneous outcomes should be independent of network arrival order.
      for (const field of ["phase", "round", "winner", "players", "runoff", "log"])
        assert.deepEqual(replay[field], game[field], "Reversed arrival changed " + field);
      metrics.reordered++;
    }
    const wasNight = phase === "night";
    predict(sent);
    if (wasNight) inspect(copId, new Map());
    if (wasNight && trackerId) inspect(trackerId, new Map());
  }
  inspectHost(new Map());
  for (const id of ids) inspect(id, new Map());
  reject(game, "host", { type: "advance", force: true });
  if (silent) {
    assert.equal(winner, "draw");
    assert.equal(round, 3);
  }
  host({ type: "rematch" });
  const reset = view(game, "host");
  assert.equal(reset.phase, "lobby");
  assert.equal(reset.turn, turn + 1);
  assert.equal(reset.players.length, size);
  assert.deepEqual(reset.options, { vigilante, tracker, revealDead });
  assert.ok(!reset.players.some((p) => p.role));
  assert.ok(!reset.winner);
  assert.equal(reset.log.length, 0);
  for (const id of ids) {
    const fresh = view(game, id).me;
    assert.equal(fresh.role, null);
    assert.equal(fresh.spent || fresh.ready || fresh.submitted, false);
    assert.equal(
      fresh.intel.length + fresh.allies.length + fresh.teamPicks.length + fresh.traces.length,
      0,
    );
  }
  metrics.rematches++;
  metrics.games++;
  metrics[winner]++;

  if (!silent && !flaky) {
    const key = size + (expected.vigilante ? "+V" : "") + (expected.tracker ? "+T" : "");
    const summary = breakdown.get(key) ?? {
      seats: size,
      vigilante: Boolean(expected.vigilante),
      tracker: Boolean(expected.tracker),
      games: 0,
      mafia: 0,
      town: 0,
      draw: 0,
      rounds: 0,
    };
    summary.games++;
    summary[winner]++;
    summary.rounds += round;
    breakdown.set(key, summary);
  }
}

for (let seed = firstSeed; seed < firstSeed + games; seed++) {
  try {
    table(seed);
  } catch (error) {
    console.error(
      "Replay with DISCUSSION=" + discussionMode,
      process.execPath,
      process.argv[1],
      "1",
      seed,
      process.argv[4] ?? "",
    );
    throw error;
  }
}
if (process.env.QA_MD === "1") report();
else console.log(JSON.stringify({ firstSeed, ...metrics }));
if (process.env.QA_MD !== "1" && process.env.TABLE_STATS === "1") {
  // Descriptive outcomes for connected bots. No speech or social inference.
  console.table(
    [...breakdown.values()].sort(
      (a, b) => a.seats - b.seats || a.vigilante - b.vigilante || a.tracker - b.tracker,
    ),
  );
}

// Setting QA_MD=1 turns the same run into a reproducible Markdown report.
function report() {
  const n = (value) => value.toLocaleString("en-US");
  const m = metrics;
  const title = "# Mafia playtest report";
  const command =
    "DISCUSSION=" + discussionMode + " QA_MD=1 node tests/simulate.mjs " + games + " " + firstSeed;
  console.log(`${title}

**${n(games)} complete simulated games, zero assertion failures.** Seeds ${n(firstSeed)} through ${n(firstSeed + games - 1)}. Each bot chooses from its own view. An independent reference model uses the deal and the submitted commands to predict legal targets, deaths, clues, runoffs and the winner.

## What changed after each action?

| Check | Passing cases | Expected behavior |
| --- | ---: | --- |
| Private player views | ${n(m.privateViews)} | Hidden roles, private clues and host controls stay out of unrelated views. Among players, only living Mafia can see allied night choices. |
| Secret submissions | ${n(m.hiddenUpdates)} | A private action leaves an unrelated player’s entire response unchanged. |
| Immediate Cop results | ${n(m.investigations)} | The Cop gets the target ID and Mafia status immediately. The target sees no change. Night resolution records the clue exactly once. |
| Changed Cop passes | ${n(m.changedPasses)} | The Cop can replace a pass with an investigation. |
| Blocked Cop edits | ${n(m.lockedChoices)} | After seeing a result, the Cop cannot switch targets or change to a pass. Identical retries still work. |
| Tracker reports | ${n(m.traces)} | Only the Tracker receives the private activity report. A report never names the destination or role. |
| Storage round trips | ${n(m.reloaded)} | Saving and restoring game state as JSON keeps the same player’s confirmation or current choice. |
| Duplicate commands | ${n(m.duplicates)} | Retrying an identical action leaves state unchanged. |
| Different arrival order | ${n(m.reordered)} | Replaying final choices in reverse order gives the same result and public log. |
| Missing decisions | ${n(m.forced)} | Advancing with missing responses requires an explicit host override. |
| Rematches | ${n(m.rematches)} | The roster stays. Old roles, clues, submissions, ally lists and the game log clear. |

The run included ${n(m.night)} nights, ${n(m.shots)} Vigilante shots, ${n(m.saves)} successful saves, ${n(m.runoff)} runoffs and ${n(m.doubleTie)} repeated ties. The simulator also rejected ${n(m.rejected)} invalid commands and verified that each left the game unchanged.

The Tracker played in ${n(m.trackerTables)} games, including ${n(m.trackerAndVigilante)} with a Vigilante. Activity checks included ${n(m.tracedTiedMark)} Mafia choices that ended in ties, ${n(m.tracedBlockedShot)} shots stopped by a Doctor and ${n(m.tracedMissing)} missing decisions.

## Repeat the run

Use Node.js 22 or newer from the project root.

\`\`\`sh
${command}
\`\`\`

A complete 640-seed cycle covers 5–14 seats, every combination of Vigilante, Tracker and elimination reveal settings, random check-ins, missed actions and deliberate all-pass draws. Mixed mode adds Cop claims and Mafia bluffs at selected tables. On a failure, the simulator prints a command to replay that single seed.

These checks exercise the game engine in memory with synthetic players. Database concurrency, real phone reconnections and screen privacy require separate tests. Scripted choices cannot estimate how often real people will win.`);
}
