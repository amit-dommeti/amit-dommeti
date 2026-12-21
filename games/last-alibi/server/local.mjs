import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { GameError, handle } from "../game/service.mjs";

// Local development only. Restarting the server discards every room.
export function localRooms(root = import.meta.dirname + "/..") {
  const sqlite = new DatabaseSync(":memory:");
  const schema = join(root, "drizzle");
  for (const file of readdirSync(schema)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    sqlite.exec(readFileSync(join(schema, file), "utf8"));
  }

  // Match the room service's small prepared-statement interface.
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind: (...args) => ({
          first: () => statement.get(...args) ?? null,
          run: () => ({ meta: { changes: statement.run(...args).changes } }),
        }),
      };
    },
  };

  async function middleware(req, res) {
    function send(status, data) {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      });
      res.end(JSON.stringify(data));
    }
    if (req.method !== "POST") return send(405, { error: "POST required." });
    const site = req.headers["sec-fetch-site"];
    if (
      (site && site !== "same-origin") ||
      !/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? "")
    ) {
      return send(403, { error: "Open the room directly." });
    }
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 2500) return send(413, { error: "That message is too large." });
        chunks.push(chunk);
      }
      const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      send(200, await handle(db, input));
    } catch (e) {
      if (e instanceof SyntaxError) return send(400, { error: "Use a valid game request." });
      if (e instanceof GameError) return send(e.status, { error: e.message });
      send(503, { error: "Room service temporarily unavailable." });
    }
  }
  return { middleware, close: () => sqlite.close() };
}
