import { apply, createGame, view } from "./engine.mjs";

const AGE = 16 * 60 * 60 * 1000;
export class GameError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function check(ok, message, status) {
  if (!ok) throw new GameError(message, status);
}
const token = (t) => typeof t === "string" && /^[a-f0-9]{32}$/.test(t);
const hash = async (t) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
function command(game, actor, cmd) {
  try {
    apply(game, actor, cmd);
  } catch (e) {
    throw new GameError(e.message);
  }
}
const revConflict = "The table changed. Review the latest seats and try again.";
const noSeat =
  "This device no longer has a seat. Ask the host for a replacement QR.";
const noRoom = "That room is closed or expired. Check the code with your host.";
function snapshot(row, record, actor) {
  return {
    code: row.code,
    revision: row.revision,
    host: actor === "host",
    game: view(record.game, actor),
  };
}

// Only the browser knows its own capability. Neither seat IDs nor names grant access.
// All writes guard the revision and retry on contention. A phase token separately
// prevents a delayed action from silently landing in a later turn of the same type.
export async function handle(db, b, now = Date.now()) {
  check(
    b &&
      typeof b === "object" &&
      typeof b.code === "string" &&
      /^[A-Z2-9]{6}$/.test(b.code),
    "Enter a six-character room code.",
  );
  const { code, type, rid } = b;
  check(token(b.key), "Missing device key. Open the room again.");
  if (type !== "state") check(token(rid), "Refresh the page to try again.");
  const key = await hash(b.key);
  const ticket = token(b.ticket) ? await hash(b.ticket) : null;
  if (type === "create") {
    const initial = {
      game: createGame(),
      keys: { host: key },
      tickets: {},
      history: [],
    };
    // Expired games are inaccessible even before the next bounded sweep.
    await db
      .prepare(
        "DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires <= ? LIMIT 100)",
      )
      .bind(now)
      .run();
    const r = await db
      .prepare(
        "INSERT OR IGNORE INTO rooms (code,revision,expires,data) VALUES (?,1,?,?)",
      )
      .bind(code, now + AGE, JSON.stringify(initial))
      .run();
    if (r.meta.changes) return snapshot({ code, revision: 1 }, initial, "host");
  }
  // Bounded retries plus client backoff keep simultaneous votes safe.
  for (let i = 0; i < 28; i++) {
    const row = await db
      .prepare(
        "SELECT code,revision,data FROM rooms WHERE code=? AND expires>?",
      )
      .bind(code, now)
      .first();
    check(row, noRoom, 404);
    const record = JSON.parse(row.data);
    const { game, keys, tickets, history } = record;
    let actor = Object.keys(keys).find((id) => keys[id] === key);
    if (type === "create")
      check(actor === "host", "That code is in use. Create a new room.", 409);
    if (
      type === "state" ||
      type === "create" ||
      (actor &&
        (type === "join" ||
          history.some(([id, r]) => id === actor && r === rid)))
    ) {
      check(actor, noSeat, 403);
      return snapshot(row, record, actor);
    }
    if (type === "join") {
      check(
        game.phase === "lobby",
        "This game has started. Ask the host to reconnect a seat, or join the next deal.",
        409,
      );
      check(
        typeof b.name === "string" &&
          b.name.length <= 24 &&
          /[\p{L}\p{N}\p{S}]/u.test(b.name) &&
          !/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(b.name),
        "Choose a short name without hidden characters.",
      );
      actor = "p" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
      command(game, "host", { type: "add", id: actor, name: b.name });
      keys[actor] = key;
    } else if (type === "claim") {
      check(!actor, "You already have a seat here.");
      actor = Object.keys(tickets).find(
        (id) => tickets[id].digest === ticket && tickets[id].expires > now,
      );
      check(
        actor && keys[actor],
        "This recovery code is no longer valid. Request a fresh one.",
        403,
      );
      keys[actor] = key;
      delete tickets[actor];
    } else {
      check(actor, noSeat, 403);
      const host = actor === "host";
      if (type === "close") {
        check(host, "Only the host can close this room.", 403);
        const result = await db
          .prepare("DELETE FROM rooms WHERE code=? AND revision=? AND data=?")
          .bind(code, row.revision, row.data)
          .run();
        if (result.meta.changes) return { closed: true };
        continue;
      }
      if (type === "leave") {
        check(!host, "The host can close the room instead.");
        command(game, "host", { type: "remove", id: actor });
        delete keys[actor];
        delete tickets[actor];
      } else if (type === "issue") {
        check(
          host &&
            typeof b.id === "string" &&
            Object.hasOwn(keys, b.id) &&
            ticket,
          "Only the host can replace an existing seat.",
          403,
        );
        tickets[b.id] = { digest: ticket, expires: now + 120000 };
      } else {
        check(
          type === "command" && b.cmd && typeof b.cmd === "object",
          "Unknown request.",
        );
        check(
          game.turn === b.turn,
          "That turn has ended. Your screen will catch up.",
          409,
        );
        const cmd = b.cmd;
        check(
          cmd.type !== "add",
          "New players must join from their own devices.",
        );
        if (cmd.type === "deal")
          check(b.revision === row.revision, revConflict, 409);
        if (cmd.type === "remove")
          check(host && typeof cmd.id === "string", "Host only.", 403);
        // A recovered connection can deliver an old ballot even after its
        // request ID has aged out. Order each seat's edits independently.
        if (cmd.type === "pick") {
          const last = record.picks?.[actor];
          check(
            !last ||
              last.turn !== game.turn ||
              (Number.isSafeInteger(b.revision) &&
                b.revision >= last.revision &&
                b.revision <= row.revision),
            "This choice was changed on another screen. Check your latest choice.",
            409,
          );
          record.picks ??= {};
          record.picks[actor] = { turn: game.turn, revision: row.revision + 1 };
        }
        command(game, actor, cmd);
        if (cmd.type === "advance" || cmd.type === "rematch")
          delete record.picks;
        if (cmd.type === "remove") {
          delete keys[cmd.id];
          delete tickets[cmd.id];
        }
        if (cmd.type === "rematch") record.tickets = {};
      }
    }
    // Keep a compact per-seat retry window. No role, ballot or credential in it.
    if (type !== "leave") {
      record.history = history.filter(([id]) => keys[id] && id !== actor);
      record.history.push(...history.filter(([id]) => id === actor).slice(-4), [
        actor,
        rid,
      ]);
    }
    const write = await db
      .prepare(
        "UPDATE rooms SET data=?, revision=revision+1, expires=? WHERE code=? AND revision=? AND data=?",
      )
      .bind(JSON.stringify(record), now + AGE, code, row.revision, row.data)
      .run();
    if (write.meta.changes)
      return type === "leave"
        ? { closed: true }
        : snapshot({ code, revision: row.revision + 1 }, record, actor);
  }
  throw new GameError("The table is busy. Trying again…", 503);
}
