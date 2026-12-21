import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { localRooms } from "../server/local.mjs";

const token = () => randomBytes(16).toString("hex");

function fixture(t) {
  const { middleware, close } = localRooms();
  t.after(close);
  return async (data, expected = 200, overrides = {}) => {
    const text = typeof data === "string" ? data : JSON.stringify(data);
    const req = Object.assign(Readable.from([Buffer.from(text)]), {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      ...overrides,
    });
    let status, headers, body;
    await middleware(req, {
      writeHead(s, h) {
        status = s;
        headers = h;
      },
      end(serialized) {
        body = JSON.parse(serialized);
      },
    });
    assert.equal(status, expected);
    assert.match(headers["Cache-Control"], /no-store/);
    return body;
  };
}

test("local room joins, deals, restores a private seat and closes", async (t) => {
  const request = fixture(t);
  const code = "ABCDEF";
  const host = token();
  const send = (key, type, input = {}, status) =>
    request({ code, key, type, rid: token(), ...input }, status);
  await send(host, "create");
  const keys = Array.from({ length: 5 }, token);
  await Promise.all(keys.map((key, i) => send(key, "join", { name: "Player " + i })));
  const lobby = await send(host, "state");
  const deal = await send(host, "command", {
    revision: lobby.revision,
    turn: lobby.game.turn,
    cmd: { type: "deal" },
  });
  assert.equal(deal.game.phase, "reveal");
  const seat = await send(keys[0], "state");
  assert.equal(seat.host, false);
  assert.equal(seat.game.me.role, deal.game.players.find((p) => p.id === seat.game.me.id).role);
  assert.equal(seat.game.players.filter((p) => p.role).length, 1);
  await send(token(), "state", {}, 403);
  await send(host, "close");
  await send(keys[0], "state", {}, 404);
});

test("local API checks method, source, JSON and payload size", async (t) => {
  const request = fixture(t);
  await request({}, 405, { method: "GET" });
  await request({}, 403, { headers: { "content-type": "text/plain" } });
  await request({}, 403, {
    headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
  });
  await request("{", 400);
  await request("a".repeat(2501), 413);
});
