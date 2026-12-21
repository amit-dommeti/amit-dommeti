import { useEffect, useRef, useState } from "react";
import { apply, createGame, view } from "./engine.mjs";
import { createPractice, playBots } from "./bots.mjs";
const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
function freshCode() {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (x) => letters[x % 32],
  ).join("");
}
export const cleanCode = (s) =>
  s
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, "")
    .slice(0, 6);
const cached = {};
const prefix = "alibi:";
export function save(k, v) {
  cached[k] = v;
  try {
    if (v == null) localStorage.removeItem(prefix + k);
    else localStorage.setItem(prefix + k, v);
  } catch {}
}
export function read(k) {
  try {
    return localStorage.getItem(prefix + k) ?? cached[k];
  } catch {
    return cached[k];
  }
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function request(body, tries = 3) {
  let error;
  for (let n = 0; n < tries; n++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6200);
    try {
      const response = await fetch("/api/room", {
        method: "POST",
        body: JSON.stringify(body),
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) {
        const e = new Error(
          result.error || "This request could not be completed.",
        );
        e.status = response.status;
        throw e;
      }
      if (!result.game && !result.closed) throw new Error("Connection lost.");
      return result;
    } catch (e) {
      if (e.status && e.status < 500 && e.status !== 429) throw e;
      error = new Error(
        "Connection interrupted. Your choice may not have reached the room. Check your connection and try again.",
      );
    } finally {
      clearTimeout(timer);
    }
    if (n + 1 < tries) await pause(370 * 2 ** n + Math.random() * 180);
  }
  throw error;
}

export function useRoom() {
  const [locked, lock] = useState(false);
  const [screen, setScreen] = useState("home"),
    [packet, update] = useState(null),
    [invite, setInvite] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [net, setNet] = useState("live"),
    [last, setLast] = useState(""),
    [mode, setMode] = useState("live");
  const ctx = useRef(null),
    local = useRef(null),
    working = useRef(false),
    revision = useRef(-1),
    init = useRef(false),
    sync = useRef(null);
  function route(next, search = "") {
    setScreen(next);
    history.replaceState(null, "", location.pathname + search);
  }
  function home() {
    lock(false);
    ctx.current = null;
    local.current = null;
    revision.current = -1;
    setBusy(false);
    working.current = false;
    setErr("");
    setNet("live");
    update(null);
    setMode("live");
    setInvite("");
    setLast(read("last"));
    route("home");
  }
  function forget(code) {
    save("seat:" + code, null);
    if (read("last") === code) save("last", null);
  }
  function accept(session, data) {
    if (session !== ctx.current || revision.current > data.revision) return;
    setNet("live");
    if (revision.current === data.revision) return;
    revision.current = data.revision;
    update(data);
  }
  function failedSeat(session, e) {
    if (ctx.current !== session) return;
    if (e.status === 404 || e.status === 403) {
      forget(session.code);
      home();
      setErr(e.message);
    } else setNet("retry");
  }
  async function connect(type, code, name, ticket) {
    if (working.current) return;
    if (code.length !== 6) {
      setErr("Enter all six characters of the room code.");
      return;
    }
    if (type === "create" && read("seat:" + code)) code = freshCode();
    if (type === "join" && read("seat:" + code)) type = "state";
    const key = (type === "state" ? read("seat:" + code) : null) || token();
    const session = { code, key, ...(ticket ? { ticket } : {}) };
    ctx.current = session;
    revision.current = -1;
    setMode("live");
    setErr("");
    working.current = true;
    setBusy(true);
    const body = { type, code, key, name, ticket, rid: token() };
    // Keep the key across an accidental refresh, even if the response is lost.
    const prior = read("last");
    if (type !== "state") {
      save("seat:" + code, key);
      save("last", code);
    }
    try {
      const data = await request(body);
      if (ctx.current !== session) return;
      save("seat:" + code, key);
      save("last", code);
      delete session.ticket;
      accept(session, data);
      route("room", "?room=" + code);
    } catch (e) {
      if (ctx.current !== session) return;
      if (!e.status && ["create", "join", "claim"].includes(type)) {
        // A response can be lost after the server accepted the seat.
        save("seat:" + code, key);
        save("last", code);
        home();
        setErr(
          "We lost the reply. Try resuming " + code + " once you’re connected.",
        );
      } else {
        if (type !== "state" && read("seat:" + code) === key) {
          forget(code);
          if (prior) save("last", prior);
        }
        if (type === "state" && [403, 404].includes(e.status)) {
          forget(code);
          if (e.status === 403) {
            setInvite(code);
            route("join", "?room=" + code);
          } else home();
        }
        setErr(e.message);
      }
    } finally {
      if (ctx.current === session) {
        setBusy(false);
        working.current = false;
      }
    }
  }
  function openCode(code) {
    if (read("seat:" + code)) return connect("state", code);
    setInvite(code);
    setErr("");
    route("join", code ? "?room=" + code : "");
  }
  function storeLocal(g, actor, kind, briefing = false) {
    local.current = { g, actor, kind, briefing };
    setMode(kind);
    setErr("");
    update({
      briefing,
      game: view(g, actor),
      host: actor === "host",
      code: kind === "pass" ? "Table" : "Practice",
      revision: g.turn,
    });
    try {
      sessionStorage.setItem("alibi-table:" + kind, JSON.stringify(g));
    } catch {}
    if (screen !== "room") route("room", "?mode=" + kind);
  }
  function localMode(kind, reset = false, role) {
    let g;
    if (!reset)
      try {
        g = JSON.parse(sessionStorage.getItem("alibi-table:" + kind));
      } catch {}
    if (!g) g = kind === "pass" ? createGame() : createPractice(role);
    lock(
      kind === "pass" && !["ended", "lobby"].includes(g.phase) && !!g.narrator,
    );
    storeLocal(g, kind === "pass" ? "host" : "p0", kind);
  }
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    const qs = new URLSearchParams(location.search);
    let code = cleanCode(qs.get("room") || "");
    const ticket = location.hash.slice(1);
    setLast(read("last"));
    for (const file of [
      "mafia",
      "doctor",
      "cop",
      "vigilante",
      "tracker",
      "villager",
      "host",
    ]) {
      const im = new Image();
      im.src = "/" + file + ".webp";
    }
    if (code && /^[a-f0-9]{32}$/.test(ticket)) {
      const saved = read("seat:" + code);
      setInvite(code);
      ctx.current = { ticket };
      route("recover", "?room=" + code);
      if (saved) {
        const current = ctx.current;
        setBusy(true);
        request({ type: "state", code, key: saved })
          .then(() => {
            if (ctx.current !== current) return;
            home();
            setErr(
              "This browser already has a seat. Scan the recovery code on a new device.",
            );
          })
          .catch((error) => {
            if (ctx.current !== current) return;
            if (error.status === 403) forget(code);
            else {
              home();
              setErr(
                "Couldn’t check the previous seat. Scan again when connected.",
              );
            }
          })
          .finally(() => {
            if (ctx.current === current) setBusy(false);
          });
      }
    } else if (code) openCode(code);
    else if (qs.get("mode") === "demo") localMode("practice", true, "cop");
    else if (["practice", "pass"].includes(qs.get("mode")))
      localMode(qs.get("mode"));
  }, []);
  useEffect(() => {
    if (mode !== "live" || screen !== "room") return;
    const session = ctx.current;
    let closed = false,
      timer,
      running = false,
      failures = 0;
    async function poll() {
      if (closed || session !== ctx.current || running) return;
      clearTimeout(timer);
      if (document.hidden) return;
      running = true;
      try {
        if (navigator.onLine === false) throw new Error();
        const next = await request({ ...session, type: "state" }, 1);
        if (!closed) {
          accept(session, next);
          failures = 0;
        }
      } catch (e) {
        if (!closed) {
          failures++;
          failedSeat(session, e);
        }
      } finally {
        running = false;
        if (!closed)
          timer = setTimeout(
            poll,
            failures
              ? Math.min(8000, 900 * 2 ** failures)
              : 1550 + Math.random() * 500,
          );
      }
    }
    function offline() {
      setNet("retry");
    }
    sync.current = poll;
    const events = ["visibilitychange", "pageshow", "online", "focus"];
    events.forEach((e) => window.addEventListener(e, poll));
    window.addEventListener("offline", offline);
    timer = setTimeout(poll, 950);
    return () => {
      closed = true;
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, poll));
      window.removeEventListener("offline", offline);
      sync.current = null;
    };
  }, [screen, mode]);
  async function act(cmd, operation = "command", more = {}) {
    if (working.current || !packet) return false;
    setErr("");
    if (mode !== "live") {
      const { g, actor, kind } = local.current;
      try {
        if (cmd.type === "brief" && kind === "pass" && g.phase === "day") {
          const living = g.players.filter((p) => p.alive);
          const next = living[living.findIndex((p) => p.id === actor) + 1];
          lock(!next);
          storeLocal(g, next?.id || "host", kind, !!next);
          return true;
        }
        if (cmd.type === "passed" && kind === "pass" && actor !== "host") {
          const id = view(g, "host").progress.waiting[0];
          lock(!id && !!g.narrator);
          storeLocal(g, id || "host", kind);
          return true;
        }
        if (cmd.type === "seat") {
          lock(cmd.id === "host" && actor !== "host" && !!g.narrator);
          storeLocal(g, cmd.id, kind);
          return true;
        }
        if (cmd.type === "rematch" && kind === "practice") {
          localMode(kind, true);
          return true;
        }
        const hostAct = [
          "advance",
          "deal",
          "options",
          "rematch",
          "add",
          "remove",
        ].includes(cmd.type);
        const next = structuredClone(g);
        if (kind === "practice") playBots(next, "p0");
        apply(next, hostAct ? "host" : actor, cmd);
        if (kind === "practice") playBots(next, "p0");
        if (kind === "pass" && cmd.type === "deal") next.narrator = cmd.pin;
        // Hold a confirmed Cop's own screen until they cover the private result.
        if (
          kind === "pass" &&
          !hostAct &&
          next.phase === "night" &&
          cmd.type === "pick" &&
          cmd.target &&
          view(next, actor).me.role === "cop"
        ) {
          storeLocal(next, actor, kind);
          return true;
        }
        const pending =
          kind === "pass" && !hostAct
            ? view(next, "host").progress.waiting[0]
            : null;
        if (kind === "pass" && !hostAct && !pending && next.narrator)
          lock(true);
        storeLocal(next, kind === "pass" ? pending || "host" : "p0", kind);
        return true;
      } catch (e) {
        setErr(e.message);
        return false;
      }
    }
    const session = ctx.current;
    const body = {
      ...session,
      type: operation,
      cmd,
      turn: packet.game.turn,
      revision: packet.revision,
      rid: token(),
      ...more,
    };
    working.current = true;
    setBusy(true);
    try {
      const result = await request(body);
      if (session !== ctx.current) return false;
      if (result.closed) {
        forget(session.code);
        home();
        return true;
      }
      accept(session, result);
      return true;
    } catch (e) {
      if (session !== ctx.current) return false;
      if (
        (operation === "close" || operation === "leave") &&
        [403, 404].includes(e.status)
      ) {
        forget(session.code);
        home();
        return true;
      }
      if (!e.status) setNet("retry");
      setErr(e.message);
      sync.current?.();
      return false;
    } finally {
      if (session === ctx.current) {
        working.current = false;
        setBusy(false);
      }
    }
  }
  function unlock(pin) {
    if (local.current?.g.narrator === pin) {
      lock(false);
      return true;
    }
    return false;
  }
  return {
    locked,
    unlock,
    screen,
    packet,
    invite,
    err,
    busy,
    mode,
    net,
    last,
    setErr,
    home,
    openCode,
    localMode,
    act,
    retry: () => sync.current?.(),
    host: () => connect("create", freshCode()),
    join: (code, name) => connect("join", cleanCode(code), name),
    claim: () => connect("claim", invite, null, ctx.current?.ticket),
  };
}
