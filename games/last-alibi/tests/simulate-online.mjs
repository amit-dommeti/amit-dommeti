// End-to-end service simulation. No live rooms or network access.
// node tests/simulate-online.mjs [games=160] [optional path to service.mjs]
// Node 24+. Role assignments are deliberately made by the real service.
import { strict as assert } from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

const { handle } = await import(
  process.argv[3]
    ? pathToFileURL(process.argv[3])
    : new URL("../game/service.mjs", import.meta.url)
);
const requested = Number(process.argv[2] ?? 160);
assert.ok(Number.isSafeInteger(requested) && requested > 0);
const token = () => randomBytes(16).toString("hex");
const stats = {
  games: 0,
  seats: 0,
  perSize: {},
  outcomes: { mafia: 0, town: 0, draw: 0 },
  nights: 0,
  ballots: 0,
  runoffs: 0,
  forced: 0,
  moves: 0,
  manualCorrections: 0,
  copResults: 0,
  copPassChanges: 0,
  copLockRejections: 0,
  retries: 0,
  staleRejections: 0,
  expiredRetryRejections: 0,
  joinsReconnected: 0,
  replacedPlayers: 0,
  transferredHosts: 0,
  roomIsolationChecks: 0,
  playerScreensChecked: 0,
  rematches: 0,
  dealsAfterRematch: 0,
  roomsClosed: 0,
  queries: 0,
  competingWrites: 0,
  maxRoomBytes: 0,
};
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(
  "CREATE TABLE rooms(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,expires INTEGER NOT NULL,data TEXT NOT NULL)",
);
const statements = new Map();

// Each table uses its own read barrier but all tables share one DB. Pause a
// cohort after its first SELECT so that every initial write races on one row.
function database() {
  let gate;
  function race(n) {
    if (n <= 1) return;
    assert.equal(gate, undefined);
    const latch = Promise.withResolvers();
    gate = () => {
      if (--n === 0) {
        gate = undefined;
        latch.resolve();
      }
      return latch.promise;
    };
  }
  function prepare(sql) {
    let stmt = statements.get(sql);
    if (!stmt) {
      stmt = sqlite.prepare(sql);
      statements.set(sql, stmt);
    }
    const bind = (...args) => ({
      async first(field) {
        stats.queries++;
        const row = stmt.get(...args);
        if (gate) await gate();
        return !row ? null : field ? row[field] : row;
      },
      async run() {
        stats.queries++;
        const { changes } = stmt.run(...args);
        if (/^UPDATE/i.test(sql.trim())) {
          if (!changes) stats.competingWrites++;
          else if (typeof args[0] === "string")
            stats.maxRoomBytes = Math.max(
              stats.maxRoomBytes,
              Buffer.byteLength(args[0]),
            );
        }
        return { success: true, meta: { changes } };
      },
    });
    return { bind, ...bind() };
  }
  return { race, prepare };
}

const live = (g) => g.players.filter((p) => p.alive);
const find = (g, id) => g.players.find((p) => p.id === id);
const publicSeat = ({ id, name, alive }) => ({ id, name, alive });
const sample = (arr) =>
  arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

// A seat's decision is based entirely on its own private view.
// Some tables abstain to exercise the three-quiet-round draw and others
// coordinate a split ballot to force a restricted runoff.
function choose(g, mode) {
  const { me } = g;
  if (mode === "quiet" || !me.canAct) return null;
  if (g.phase === "vote") {
    if (mode === "split" && !g.runoff.length) {
      const [first, second] = live(g);
      return me.id === first.id
        ? second.id
        : me.id === second.id
          ? first.id
          : null;
    }
    const eligible = me.targets.filter((id) => !me.allies.includes(id));
    const known = me.intel.filter(
      (r) => r.mafia && eligible.includes(r.target),
    );
    return sample(known)?.target ?? sample(eligible);
  }
  if (me.role === "mafia")
    return mode === "split" ? sample(me.targets) : me.targets[0];
  if (me.role === "vigilante" && g.round === 1) return null;
  if (me.role === "cop")
    return sample(
      me.targets.filter((id) => !me.intel.some((r) => r.target === id)),
    );
  return sample(me.targets);
}

function verifyPlayer(host, packet, id) {
  stats.playerScreensChecked++;
  assert.equal(packet.host, false);
  assert.equal(packet.code, host.code);
  assert.equal(packet.revision, host.revision);
  const g = packet.game,
    full = host.game;
  const self = find(full, id);
  assert.ok(self);
  assert.equal(g.me.id, id);
  assert.equal(g.me.role, self.role);
  assert.equal(g.phase, full.phase);
  assert.equal(g.turn, full.turn);
  assert.equal(g.winner, full.winner);
  assert.deepEqual(g.log, full.log);
  assert.equal(g.actions, undefined);
  assert.equal(g.progress, undefined);
  assert.equal(g.players.length, full.players.length);
  for (const other of g.players) {
    const expected = find(full, other.id);
    const show =
      other.id === id ||
      g.phase === "lobby" ||
      g.phase === "ended" ||
      (g.options.revealDead && !other.alive) ||
      (self.role === "mafia" && expected.role === "mafia");
    const seat = publicSeat(expected);
    if (show) seat.role = expected.role;
    assert.deepEqual(other, seat);
  }
  const allies = full.players.filter(
    (p) => self.role === "mafia" && p.role === "mafia" && p.id !== id,
  );
  assert.deepEqual(
    g.me.allies,
    allies.map((p) => p.id),
  );
  const visiblePicks =
    g.phase === "night" && self.alive
      ? full.actions.filter((a) => allies.some((p) => p.alive && p.id === a.id))
      : [];
  assert.deepEqual(g.me.teamPicks, visiblePicks);
  if (self.role !== "cop") assert.deepEqual(g.me.intel, []);
  if (self.role !== "tracker") assert.deepEqual(g.me.traces, []);
  if (!self.alive) assert.deepEqual(g.me.targets, []);
}

function room(i) {
  const db = database();
  const n = 5 + (i % 10);
  // Rotate all eight option combinations for every group size.
  const flags = Math.floor(i / 10) % 8;
  const options = {
    vigilante: !!(flags & 1),
    tracker: !!(flags & 2),
    revealDead: !!(flags & 4),
  };
  const code =
    "GAME" + String.fromCharCode(65 + (Math.floor(i / 26) % 26), 65 + (i % 26));
  const mode = i % 17 === 0 ? "quiet" : i % 7 === 0 ? "split" : "normal";
  let host = token(),
    now = 1800000000000;
  const phones = new Map();
  const intel = [];
  const send = (key, type, extra = {}, retry = token()) =>
    handle(db, { code, key, type, rid: retry, ...extra }, now);
  const state = (key = host) => send(key, "state");
  const act = (key, snap, cmd, rid) =>
    send(
      key,
      "command",
      { cmd, revision: snap.revision, turn: snap.game.turn },
      rid,
    );
  async function screens(snap, seats = snap.game.players) {
    return Promise.all(
      seats.map(async (p) => {
        const packet = await state(phones.get(p.id));
        verifyPlayer(snap, packet, p.id);
        return packet;
      }),
    );
  }
  async function init() {
    await send(host, "create");
    const keys = Array.from({ length: n }, token);
    db.race(n);
    const joined = await Promise.all(
      keys.map((key, j) => send(key, "join", { name: "Player " + (j + 1) })),
    );
    joined.forEach((packet, j) => phones.set(packet.game.me.id, keys[j]));
    assert.equal(phones.size, n);
    const lobby = await act(host, await state(), {
      type: "options",
      ...options,
    });
    assert.deepEqual(lobby.game.options, options);
    assert.equal(lobby.game.players.length, n);
    stats.seats += n;
    stats.perSize[n] = (stats.perSize[n] || 0) + 1;
    const id = sample(lobby.game.players).id;
    const resumed = await send(phones.get(id), "join", { name: "Rejoin" });
    verifyPlayer(lobby, resumed, id);
    stats.joinsReconnected++;
  }
  async function checkIsolation(wrongKey) {
    await assert.rejects(state(wrongKey), { status: 403 });
    stats.roomIsolationChecks++;
  }
  async function recover(snap, id) {
    const old = id === "host" ? host : phones.get(id);
    const previous = await state(old);
    const fresh = token(),
      ticket = token();
    await send(host, "issue", {
      id,
      ticket,
      turn: snap.game.turn,
      revision: snap.revision,
    });
    now += i % 2 ? 119999 : 1100;
    const reply = await send(fresh, "claim", { ticket });
    assert.deepEqual(reply.game, previous.game);
    await assert.rejects(state(old), { status: 403 });
    await assert.rejects(send(token(), "claim", { ticket }), { status: 403 });
    if (id === "host") {
      host = fresh;
      stats.transferredHosts++;
    } else {
      phones.set(id, fresh);
      stats.replacedPlayers++;
    }
    return state();
  }

  async function actionBatch(snap) {
    const g = snap.game;
    const eligible = live(g);
    const views = await screens(snap, eligible);
    const missing = (i + g.turn) % 11 === 0 && g.phase !== "reveal";
    const moves = views
      .slice(0, views.length - Number(missing))
      .map((packet) => {
        const me = packet.game.me;
        // Some Cops start with a pass and then choose a name later.
        const initialPass =
          g.phase === "night" && me.role === "cop" && i % 4 === 0;
        const cmd =
          g.phase === "reveal"
            ? { type: "ready" }
            : { type: "pick", target: initialPass ? null : choose(packet.game, mode) };
        return { id: me.id, key: phones.get(me.id), cmd, rid: token() };
      });
    now += 1 + Math.floor(Math.random() * 90000);
    // Include a delayed duplicate of one submission in a subset of waves.
    const cohort = g.turn % 3 === 0 ? [...moves, moves[0]] : moves;
    db.race(cohort.length);
    const responses = await Promise.all(
      cohort.map((m) => act(m.key, snap, m.cmd, m.rid)),
    );
    stats.moves += moves.length;
    stats.retries += cohort.length - moves.length;
    let after = await state();
    assert.equal(after.game.progress.done, moves.length);
    assert.equal(after.game.progress.total, eligible.length);
    const retry = sample(moves);
    const retried = await act(retry.key, snap, retry.cmd, retry.rid);
    assert.equal(retried.revision, after.revision);
    stats.retries++;
    if (missing) {
      await assert.rejects(act(host, after, { type: "advance" }));
      stats.forced++;
    }
    const cop = g.phase === "night" && eligible.find((p) => p.role === "cop");
    if (cop) {
      const move = moves.find((m) => m.id === cop.id);
      const key = phones.get(cop.id);
      const initial = views.find((v) => v.game.me.id === cop.id).game.me;
      assert.deepEqual(initial.intel, intel);
      const clue = (target) => ({
        round: g.round,
        target,
        mafia: find(g, target).role === "mafia",
      });
      // Check the command response itself, before a new poll or a host action.
      for (const response of responses.filter((r) => r.game.me.id === cop.id)) {
        assert.deepEqual(
          response.game.me.intel,
          move.cmd.target ? [...intel, clue(move.cmd.target)] : intel,
        );
      }
      if (move?.cmd.target === null && mode !== "quiet") {
        const pass = await state(key);
        assert.equal(pass.game.me.submitted, true);
        assert.equal(pass.game.me.target, null);
        assert.deepEqual(pass.game.me.intel, intel);
        const target = sample(pass.game.me.targets);
        assert.ok(target);
        move.cmd = { type: "pick", target };
        const changed = await act(key, pass, move.cmd);
        assert.deepEqual(changed.game.me.intel, [...intel, clue(target)]);
        stats.copPassChanges++;
      }
      if (move?.cmd.target) {
        const selected = move.cmd.target;
        intel.push(clue(selected));
        const confirmed = await state(key);
        assert.deepEqual(confirmed.game.me.intel, intel);
        const repeated = await act(key, confirmed, move.cmd);
        assert.deepEqual(repeated.game, confirmed.game);
        stats.copResults++;
        stats.retries++;
        const other = initial.targets.find((target) => target !== selected);
        assert.ok(other);
        for (const target of [other, null]) {
          await assert.rejects(
            act(key, repeated, { type: "pick", target }),
            { status: 400 },
          );
          assert.deepEqual(await state(key), repeated);
          stats.copLockRejections++;
        }
        after = await state();
      }
    }
    if (g.phase !== "reveal") {
      const change = moves.find(
        (m) => m.cmd.target !== null && m.id !== cop?.id,
      );
      if (change && (i + g.turn) % 5 === 0) {
        const current = await state(change.key);
        const replacement = await act(change.key, current, {
          type: "pick",
          target: null,
        });
        const duplicate = await act(change.key, snap, change.cmd, change.rid);
        assert.equal(duplicate.revision, replacement.revision);
        assert.equal(duplicate.game.me.target, null);
        // Evict the initial request from the short deduplication window.
        // A packet delayed past that window may not revert the final choice.
        if (g.round === 1) {
          let edit = replacement;
          for (const target of [
            change.cmd.target,
            null,
            change.cmd.target,
            null,
          ]) {
            now += 2000;
            edit = await act(change.key, edit, { type: "pick", target });
            stats.manualCorrections++;
          }
          await assert.rejects(act(change.key, snap, change.cmd, change.rid), {
            status: 409,
          });
          const preserved = await state(change.key);
          assert.equal(preserved.revision, edit.revision);
          assert.equal(preserved.game.me.target, null);
          stats.expiredRetryRejections++;
        }
        change.cmd = { type: "pick", target: null };
        after = await state();
        stats.manualCorrections++;
        stats.retries++;
      }
      assert.equal(after.game.actions.length, moves.length);
      for (const m of moves) {
        const saved = after.game.actions.find((a) => a.id === m.id);
        assert.equal(saved.target, m.cmd.target);
      }
    }
    if (g.phase === "night" && g.round === 1) {
      after = await recover(after, sample(eligible).id);
      if (i % 4 === 0) after = await recover(after, "host");
    }
    const finalViews = await screens(after, eligible);
    if (cop) {
      const own = finalViews.find((v) => v.game.me.id === cop.id).game.me;
      assert.deepEqual(own.intel, intel);
    }
    const result = await act(host, after, { type: "advance", force: missing });
    // A stale command with a new request ID must fail even when both the
    // original phase and current phase are votes (restricted runoff).
    const stale = sample(moves);
    await assert.rejects(act(phones.get(stale.id), snap, stale.cmd), {
      status: 409,
    });
    stats.staleRejections++;
    assert.equal((await state()).revision, result.revision);
    if (g.phase === "night") {
      if (cop)
        assert.deepEqual((await state(phones.get(cop.id))).game.me.intel, intel);
      for (const p of eligible.filter((p) =>
        ["cop", "tracker"].includes(p.role),
      )) {
        const move = after.game.actions.find((a) => a.id === p.id);
        if (!move?.target) continue;
        const own = (await state(phones.get(p.id))).game.me;
        if (p.role === "cop") {
          assert.deepEqual(own.intel.at(-1), {
            round: g.round,
            target: move.target,
            mafia: find(g, move.target).role === "mafia",
          });
        } else {
          const watched = after.game.actions.find((a) => a.id === move.target);
          assert.deepEqual(own.traces.at(-1), {
            round: g.round,
            target: move.target,
            active: !!watched?.target,
          });
        }
      }
    }
    return result;
  }

  async function play() {
    const lobby = await state();
    let snap = await act(host, lobby, { type: "deal" });
    const initial = snap.game;
    assert.equal(initial.phase, "reveal");
    for (const [role, count] of Object.entries(initial.counts)) {
      assert.equal(
        initial.players.filter((p) => p.role === role).length,
        count,
      );
    }
    let quiet = 0,
      startAlive = n;
    for (let step = 0; snap.game.phase !== "ended"; step++) {
      assert.ok(step < 13 * n, "Game failed to terminate");
      const previous = snap.game;
      if (previous.phase === "night") {
        stats.nights++;
        startAlive = live(previous).length;
      }
      if (previous.phase === "vote") {
        stats.ballots++;
        if (previous.runoff.length) stats.runoffs++;
      }
      if (previous.phase === "day") {
        now += i % 9 === 0 ? 900000 : 30000;
        snap = await act(host, snap, { type: "advance" });
        assert.equal(snap.game.phase, "vote");
      } else snap = await actionBatch(snap);
      const g = snap.game;
      assert.equal(g.turn, previous.turn + 1);
      assert.ok(g.players.every((p) => p.role === find(initial, p.id).role));
      const remaining = live(g);
      if (previous.phase === "vote" && g.phase !== "vote") {
        quiet = remaining.length === startAlive ? quiet + 1 : 0;
      }
      const mafia = remaining.filter((p) => p.role === "mafia").length;
      const winner =
        mafia === 0
          ? "town"
          : mafia * 2 >= remaining.length
            ? "mafia"
            : quiet === 3
              ? "draw"
              : null;
      assert.equal(g.winner, winner);
      assert.equal(g.phase === "ended", winner !== null);
      assert.ok(remaining.every((p) => find(previous, p.id).alive));
    }
    await screens(snap);
    stats.outcomes[snap.game.winner]++;
    const reset = await act(host, snap, { type: "rematch" });
    assert.equal(reset.game.phase, "lobby");
    assert.deepEqual(reset.game.players, lobby.game.players);
    assert.deepEqual(reset.game.options, options);
    assert.deepEqual(reset.game.log, []);
    assert.equal(reset.game.winner, null);
    for (const packet of await screens(reset)) {
      assert.deepEqual(packet.game.me.intel, []);
      assert.deepEqual(packet.game.me.traces, []);
      assert.equal(packet.game.me.submitted, false);
      assert.equal(packet.game.me.ready, false);
    }
    stats.rematches++;
    if (i % 3 === 0) {
      const second = await act(host, reset, { type: "deal" });
      assert.equal(second.game.phase, "reveal");
      await screens(second);
      stats.dealsAfterRematch++;
    }
    await send(host, "close");
    await assert.rejects(state(), { status: 404 });
    stats.roomsClosed++;
    stats.games++;
  }
  return { init, checkIsolation, play, key: () => host };
}

try {
  for (let offset = 0; offset < requested; offset += 4) {
    const rooms = Array.from(
      { length: Math.min(4, requested - offset) },
      (_, k) => room(offset + k),
    );
    await Promise.all(rooms.map((r) => r.init()));
    if (rooms.length > 1)
      await Promise.all(
        rooms.map((r, j) =>
          r.checkIsolation(rooms[(j + 1) % rooms.length].key()),
        ),
      );
    await Promise.all(rooms.map((r) => r.play()));
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM rooms").get().n, 0);
    if (stats.games % 20 === 0)
      console.error("Completed " + stats.games + " service games.");
  }
  assert.equal(stats.games, requested);
  console.log(JSON.stringify(stats, null, 2));
} finally {
  sqlite.close();
}
