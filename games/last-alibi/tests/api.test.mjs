// Integration tests use the real service and rules. SQLite runs the same SQL
// as D1. Async reads allow parallel requests to start at the same revision.
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { handle } from "../game/service.mjs";

const token = () => randomBytes(16).toString("hex");
const code = "ABCDEF";
const start = 1800000000000;

function database(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  sqlite.exec(`CREATE TABLE rooms(
    code TEXT PRIMARY KEY,
    revision INTEGER NOT NULL,
    expires INTEGER NOT NULL,
    data TEXT NOT NULL
  )`);
  let wave = null;
  let conflicts = 0;
  function holdNextRead() {
    const started = Promise.withResolvers();
    const blocked = Promise.withResolvers();
    wave = () => {
      wave = null;
      started.resolve();
      return blocked.promise;
    };
    return { read: started.promise, release: blocked.resolve };
  }
  // Hold the initial SELECT results until every participant has read them.
  // This exercises actual compare-and-retry logic even when SQL is very fast.
  function together(count) {
    if (count < 2) return;
    let allow;
    const wait = new Promise((resolve) => {
      allow = resolve;
    });
    wave = () => {
      if (--count === 0) {
        wave = null;
        allow();
      }
      return wait;
    };
  }
  function prepare(sql) {
    const stmt = sqlite.prepare(sql);
    const bind = (...args) => ({
      async first(field) {
        const row = stmt.get(...args);
        if (wave) await wave();
        if (!row) return null;
        return field ? row[field] : { ...row };
      },
      async run() {
        const { changes } = stmt.run(...args);
        if (/^UPDATE/i.test(sql.trim()) && !changes) conflicts++;
        return { success: true, meta: { changes } };
      },
    });
    return { bind, ...bind() };
  }
  return {
    prepare,
    together,
    holdNextRead,
    get conflicts() {
      return conflicts;
    },
  };
}

// Every key models a different browser. Share a phase snapshot when players
// respond simultaneously, just as they would after opening their phones.
async function table(t, count = 5) {
  const db = database(t);
  const host = token();
  const guests = Array.from({ length: count }, () => token());
  const send = (key, type, extras = {}, at = start) =>
    handle(
      db,
      {
        code,
        key,
        type,
        ...(type === "state" ? {} : { rid: token() }),
        ...extras,
      },
      at,
    );
  const state = (key = host) => send(key, "state");
  const command = (key, snapshot, cmd, rid = token()) =>
    send(key, "command", {
      rid,
      revision: snapshot.revision,
      turn: snapshot.game.turn,
      cmd,
    });
  const hostAction = async (cmd) => command(host, await state(), cmd);
  const next = () => hostAction({ type: "advance" });
  const deal = () => hostAction({ type: "deal" });
  const all = (snapshot, cmd) => {
    db.together(guests.length);
    return Promise.all(
      guests.map((key, i) =>
        command(key, snapshot, typeof cmd === "function" ? cmd(key, i) : cmd),
      ),
    );
  };
  const create = await send(host, "create");
  assert.equal(create.code, code);
  assert.equal(create.host, true);
  assert.equal(create.game.phase, "lobby");
  db.together(guests.length);
  const rows = await Promise.all(
    guests.map((key, i) => send(key, "join", { name: "Seat " + (i + 1) })),
  );
  const seat = new Map(rows.map((res, i) => [res.game.me.id, guests[i]]));
  assert.equal(seat.size, count);
  const role = (snapshot, name) =>
    snapshot.game.players.find((p) => p.role === name);
  const keyOf = (player) => seat.get(player.id);
  const night = async () => {
    const reveal = await deal();
    await all(reveal, { type: "ready" });
    const snapshot = await next();
    assert.equal(snapshot.game.phase, "night");
    return snapshot;
  };
  return {
    db,
    host,
    guests,
    send,
    state,
    command,
    hostAction,
    next,
    deal,
    all,
    role,
    keyOf,
    night,
  };
}

test("14 simultaneous joins and acknowledgments preserve every seat and choice", async (t) => {
  const {
    db,
    guests,
    host,
    send,
    state,
    command,
    hostAction,
    keyOf,
    all,
    night,
    next,
  } = await table(t, 14);
  const lobby = await state();
  assert.equal(lobby.game.players.length, 14);
  await assert.rejects(send(token(), "join", { name: "Seat 15" }));
  await hostAction({ type: "options", vigilante: true, revealDead: false });
  const snap = await night();
  assert.equal(snap.game.counts.vigilante, 1);
  assert.equal(snap.game.counts.cop, 1);
  assert.equal(snap.game.counts.doctor, 1);
  for (const p of snap.game.players) {
    const own = await state(keyOf(p));
    assert.equal(own.host, false);
    assert.equal(own.game.me.id, p.id);
    assert.equal(own.game.me.role, p.role);
    assert.equal(own.game.progress, undefined);
    assert.equal(own.game.actions, undefined);
    assert.equal(own.game.me.ready, true);
    for (const other of own.game.players) {
      if (other.id !== p.id && !own.game.me.allies.includes(other.id))
        assert.equal(other.role, undefined);
      for (const field of ["target", "intel", "submitted", "key"])
        assert.equal(other[field], undefined);
    }
    const payload = JSON.stringify(own);
    for (const secret of [host, ...guests])
      assert.ok(!payload.includes(secret));
  }
  await assert.rejects(command(host, snap, { type: "advance" }));
  await all(snap, { type: "pick", target: null });
  const checkedIn = await state();
  assert.deepEqual(checkedIn.game.progress, {
    done: 14,
    total: 14,
    waiting: [],
  });
  assert.equal(checkedIn.game.actions.length, 14);
  assert.equal((await next()).game.phase, "day");
  const vote = await next();
  assert.equal(vote.game.phase, "vote");
  const target = vote.game.players[0];
  await all(vote, (key) => ({
    type: "pick",
    target: key === keyOf(target) ? null : target.id,
  }));
  const resolved = await next();
  // Join, reveal, night move and day ballot each had 14 true contenders.
  assert.ok(db.conflicts >= 4 * 13);
  assert.equal(
    resolved.game.players.find((p) => p.id === target.id).alive,
    false,
  );
  const bystander = guests.find(
    (k) =>
      k !== keyOf(target) &&
      vote.game.players.some((p) => keyOf(p) === k && p.role === "villager"),
  );
  assert.equal(
    (await state(bystander)).game.players.find((p) => p.id === target.id).role,
    undefined,
  );
});

test("roster edits invalidate a pending deal and automatic counts follow the table", async (t) => {
  const { send, state, host, command, deal } = await table(t);
  const before = await state();
  const extra = token();
  const joined = await send(extra, "join", { name: "Eden" });
  await assert.rejects(command(host, before, { type: "deal" }));
  const changed = await state();
  assert.equal(changed.game.players.length, 6);
  assert.equal(changed.game.phase, "lobby");
  assert.equal(changed.game.counts.villager, before.game.counts.villager + 1);
  await send(extra, "leave", {
    turn: joined.game.turn,
    revision: joined.revision,
  });
  await assert.rejects(state(extra));
  await assert.rejects(command(host, changed, { type: "deal" }));
  assert.equal((await deal()).game.players.length, 5);
  await assert.rejects(send(token(), "join", { name: "Late" }));
});

test("duplicate names, invalid membership and wrong-side commands leave state unchanged", async (t) => {
  const { send, state, guests, command, host } = await table(t);
  const before = await state();
  await assert.rejects(send(token(), "join", { name: "  seat   1  " }));
  await assert.rejects(send(token(), "join", { name: "　Ｓｅａｔ １" }));
  await assert.rejects(send(token(), "join", { name: "  " }));
  await assert.rejects(state(token()));
  await assert.rejects(send(token(), "create"));
  await assert.rejects(
    send(guests[0], "close", {
      turn: before.game.turn,
      revision: before.revision,
    }),
  );
  await assert.rejects(
    command(guests[0], before, { type: "options", vigilante: true }),
  );
  await assert.rejects(
    command(guests[0], before, {
      type: "remove",
      id: before.game.players[1].id,
    }),
  );
  await assert.rejects(command(guests[0], before, { type: "deal" }));
  await assert.rejects(command(host, before, { type: "ready" }));
  assert.deepEqual((await state()).game, before.game);
});

test("one phone retrying a join can never occupy two seats", async (t) => {
  const { db, send, state } = await table(t, 4);
  const key = token(),
    rid = token();
  const join = () => send(key, "join", { name: "Jordan", rid });
  db.together(3);
  const results = await Promise.all([join(), join(), join()]);
  for (const reply of results)
    assert.equal(reply.game.me.id, results[0].game.me.id);
  const again = await state(key);
  assert.equal(again.game.me.id, results[0].game.me.id);
  assert.equal((await state()).game.players.length, 5);
});

test("a retried choice never overwrites a newer choice or advances another turn", async (t) => {
  const { host, night, role, keyOf, state, command, all } = await table(t);
  const n = await night();
  const mafia = keyOf(role(n, "mafia"));
  const target = role(n, "villager").id;
  const pick = { type: "pick", target },
    rid = token();
  await command(mafia, n, pick, rid);
  const again = await command(mafia, n, pick, rid);
  assert.equal(again.game.me.target, target);
  assert.equal((await state()).game.progress.done, 1);
  await all(await state(), { type: "pick", target: null });
  await command(mafia, n, pick, rid);
  const restored = await state(mafia);
  assert.equal(restored.game.me.target, null);
  assert.equal(restored.game.me.submitted, true);
  const advance = token();
  await command(host, n, { type: "advance" }, advance);
  await command(host, n, { type: "advance" }, advance);
  const day = await state();
  assert.equal(day.game.phase, "day");
  assert.ok(day.game.players.every((p) => p.alive));
  await assert.rejects(command(host, n, { type: "advance" }));
  const vote = await command(host, day, { type: "advance" });
  assert.equal(vote.game.phase, "vote");
  await assert.rejects(command(mafia, n, pick));
  assert.equal((await state()).game.progress.done, 0);
});

test("a host closing the night resolves only a successfully committed late choice", async (t) => {
  const { db, host, night, keyOf, role, state, command } = await table(t);
  const n = await night();
  const mafia = keyOf(role(n, "mafia"));
  const target = role(n, "doctor").id;
  db.together(2);
  const [advance, pick] = await Promise.allSettled([
    command(host, n, { type: "advance", force: true }),
    command(mafia, n, { type: "pick", target }),
  ]);
  assert.equal(advance.status, "fulfilled");
  const day = await state();
  assert.equal(day.game.phase, "day");
  assert.equal(
    day.game.players.find((p) => p.id === target).alive,
    pick.status === "rejected",
  );
  assert.equal(day.game.actions.length, 0);
});

test("a racing night choice cannot restore a closed room", async (t) => {
  const { db, host, night, keyOf, role, state, command, send } = await table(t);
  const n = await night();
  const mafia = keyOf(role(n, "mafia"));
  const target = role(n, "doctor").id;
  db.together(2);
  const [close] = await Promise.allSettled([
    send(host, "close", { turn: n.game.turn, revision: n.revision }),
    command(mafia, n, { type: "pick", target }),
  ]);
  assert.equal(close.status, "fulfilled");
  await assert.rejects(state());
  await assert.rejects(state(mafia));
  await assert.rejects(send(token(), "join", { name: "Late" }));
});

test("seat replacement transfers a single role, invalidates the old device and preserves its choice", async (t) => {
  const { night, keyOf, role, state, host, send, command } = await table(t);
  const n = await night();
  const cop = role(n, "cop");
  const old = keyOf(cop);
  const target = role(n, "mafia").id;
  await command(old, n, { type: "pick", target });
  const ticket = token();
  const before = await state();
  const fields = {
    id: cop.id,
    ticket,
    turn: before.game.turn,
    revision: before.revision,
  };
  await assert.rejects(send(keyOf(role(n, "doctor")), "issue", fields));
  await send(host, "issue", fields);
  await assert.rejects(send(token(), "claim", { ticket: token() }));
  const replacement = token();
  const transfer = await send(replacement, "claim", { ticket });
  assert.equal(transfer.host, false);
  assert.equal(transfer.game.me.id, cop.id);
  assert.equal(transfer.game.me.role, "cop");
  assert.equal(transfer.game.me.target, target);
  await assert.rejects(state(old));
  await assert.rejects(command(old, n, { type: "pick", target: null }));
  await assert.rejects(send(token(), "claim", { ticket }));
  assert.equal((await state()).game.players.length, 5);
  assert.equal((await state(replacement)).game.me.id, cop.id);
});

test("room expiry rejects both keys and new guests", async (t) => {
  const { db, host, send, guests } = await table(t);
  const { expires } = await db
    .prepare("SELECT expires FROM rooms WHERE code=?")
    .bind(code)
    .first();
  assert.ok(expires > start);
  await assert.rejects(send(host, "state", {}, expires + 1));
  await assert.rejects(send(guests[0], "state", {}, expires + 1));
  await assert.rejects(send(token(), "join", { name: "Eden" }, expires + 1));
});

test("only one replacement can take over hosting, and its retry is safe", async (t) => {
  const { db, host, send, guests, state, deal } = await table(t);
  const revealed = await deal();
  const ticket = token();
  await send(host, "issue", { id: "host", ticket });
  await assert.rejects(send(guests[0], "claim", { ticket }));
  const keys = [token(), token()];
  const requests = keys.map((key) => ({ key, rid: token() }));
  const claim = ({ key, rid }) => send(key, "claim", { ticket, rid });
  db.together(2);
  const results = await Promise.allSettled(requests.map(claim));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const winner = results.findIndex((r) => r.status === "fulfilled");
  const owner = await claim(requests[winner]);
  assert.equal(owner.host, true);
  assert.deepEqual(owner.game.players, revealed.game.players);
  await assert.rejects(state(host));
  await assert.rejects(state(keys[1 - winner]));
  assert.equal((await state(guests[0])).host, false);
});

test("only the latest recovery link is valid and the two-minute deadline is strict", async (t) => {
  const { send, host, state, keyOf } = await table(t);
  const seat = (await state()).game.players[0];
  const a = token(),
    b = token();
  for (const ticket of [a, b])
    await send(host, "issue", { id: seat.id, ticket });
  await assert.rejects(send(token(), "claim", { ticket: a }, start + 1), {
    status: 403,
  });
  await assert.rejects(send(token(), "claim", { ticket: b }, start + 120000), {
    status: 403,
  });
  assert.equal(
    (await send(keyOf(seat), "state", {}, start + 120001)).game.me.id,
    seat.id,
  );
});

test("private inspection, town victory and clean rematch survive round trips", async (t) => {
  const {
    night,
    role,
    keyOf,
    state,
    host,
    send,
    all,
    next,
    command,
    hostAction,
  } = await table(t);
  const n = await night();
  const cop = keyOf(role(n, "cop"));
  const mafia = role(n, "mafia");
  const villager = keyOf(role(n, "villager"));
  await assert.rejects(
    command(villager, n, { type: "pick", target: mafia.id }),
  );
  await all(n, (key) => ({
    type: "pick",
    target: key === cop ? mafia.id : null,
  }));
  await next();
  assert.deepEqual((await state(cop)).game.me.intel, [
    { round: 1, target: mafia.id, mafia: true },
  ]);
  assert.deepEqual((await state(villager)).game.me.intel, []);
  const vote = await next();
  await all(vote, (key) => ({
    type: "pick",
    target: key === keyOf(mafia) ? null : mafia.id,
  }));
  const result = await next();
  assert.equal(result.game.phase, "ended");
  assert.equal(result.game.winner, "town");
  assert.ok((await state(villager)).game.players.every((p) => p.role));
  const ticket = token();
  await send(host, "issue", { id: mafia.id, ticket });
  const rematch = await hostAction({ type: "rematch" });
  assert.equal(rematch.game.phase, "lobby");
  assert.ok(rematch.game.players.every((p) => p.alive && !p.role));
  assert.deepEqual((await state(cop)).game.me.intel, []);
  await assert.rejects(send(token(), "claim", { ticket }));
  await assert.rejects(
    command(villager, vote, { type: "pick", target: mafia.id }),
  );
});

test("a room stays active for sixteen hours after a move, regardless of polling", async (t) => {
  const { host, send, guests, state } = await table(t);
  const lobby = await state();
  const ttl = 16 * 60 * 60 * 1000;
  const moved = await send(
    host,
    "command",
    {
      cmd: { type: "options", revealDead: false },
      turn: lobby.game.turn,
      revision: lobby.revision,
    },
    start + ttl - 1,
  );
  const expires = start + ttl * 2 - 1;
  const reconnect = await send(guests[0], "state", {}, expires - 1);
  assert.equal(reconnect.revision, moved.revision);
  await assert.rejects(send(host, "state", {}, expires), { status: 404 });
  const fresh = await send(token(), "create", {}, expires + 1);
  assert.equal(fresh.game.players.length, 0);
  await assert.rejects(send(host, "state", {}, expires + 2), { status: 403 });
});

for (const op of ["command", "close"]) {
  test(
    "delayed " +
      op +
      " cannot alter another room reusing its code and revision",
    async (t) => {
      const { db, host, state, send } = await table(t, 0);
      const old = await state();
      const pending = db.holdNextRead();
      const delayed = send(host, op, {
        turn: old.game.turn,
        revision: old.revision,
        cmd: { type: "options", vigilante: true },
      });
      await pending.read;
      await send(host, "close");
      const other = token();
      const fresh = await send(other, "create");
      assert.equal(fresh.revision, old.revision);
      pending.release();
      await assert.rejects(delayed, { status: 403 });
      assert.deepEqual(await state(other), fresh);
    },
  );
}

test("every supported table size can join and submit one simultaneous night", async (t) => {
  for (let count = 5; count <= 14; count++) {
    const { state, all, night, next } = await table(t, count);
    const snap = await night();
    assert.equal(snap.game.players.length, count);
    assert.equal(snap.game.counts.cop, 1);
    assert.equal(snap.game.counts.doctor, 1);
    assert.equal(
      Object.values(snap.game.counts).reduce((a, b) => a + b, 0),
      count,
    );
    await all(snap, { type: "pick", target: null });
    assert.equal((await state()).game.progress.done, count);
    assert.equal((await next()).game.phase, "day");
  }
});

test("a delayed retry cannot replace a sixth edit after the ID falls out of history", async (t) => {
  const { night, role, keyOf, state, command } = await table(t);
  const snapshot = await night(),
    key = keyOf(role(snapshot, "mafia")),
    rid = token();
  const pick = { type: "pick", target: role(snapshot, "villager").id };
  let latest = await command(key, snapshot, pick, rid);
  for (let i = 0; i < 5; i++)
    latest = await command(key, latest, {
      type: "pick",
      target: i % 2 ? pick.target : null,
    });
  await assert.rejects(
    command(key, snapshot, pick, rid),
    (e) => e.status === 409,
  );
  const restored = await state(key);
  assert.equal(restored.game.me.target, null);
  assert.equal(restored.revision, latest.revision);
  await command(key, restored, pick);
  assert.equal((await state(key)).game.me.target, pick.target);
});
