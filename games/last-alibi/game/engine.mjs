// Mafia · Last Alibi · rules only. The server owns the game and decides who is
// allowed to act. Keep hidden roles and unrevealed ballots out of public views.
const MIN = 5,
  MAX = 14;

function requireRule(ok, message) {
  if (!ok) throw new Error(message);
}

// Use rejection sampling for unbiased seats, including non-power-of-two tables.
// The optional float source is only for deterministic node:test fixtures.
function draw(bound, random) {
  if (random !== undefined) {
    const sample = random();
    requireRule(sample >= 0 && sample < 1, "Invalid random sample.");
    return Math.floor(sample * bound);
  }
  const range = 2 ** 32;
  const limit = range - (range % bound);
  const value = new Uint32Array(1);
  do crypto.getRandomValues(value);
  while (value[0] >= limit);
  return value[0] % bound;
}

function shuffledDeck(counts, random) {
  const cards = Object.entries(counts).flatMap(([role, size]) =>
    Array(size).fill(role),
  );
  for (let i = cards.length - 1; i > 0; --i) {
    const j = draw(i + 1, random);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

// Empty ballots never create a runoff. All top scorers enter a tied vote.
// Resolve in seat order, independent of which phone checked in first.
function leaders(targets, candidates) {
  const counts = new Map(candidates.map((id) => [id, 0]));
  let max = 0;
  for (const target of targets) {
    if (!counts.has(target)) continue;
    const n = counts.get(target) + 1;
    counts.set(target, n);
    max = Math.max(max, n);
  }
  return {
    leaders: max ? candidates.filter((id) => counts.get(id) === max) : [],
    totals: Object.fromEntries(counts),
  };
}

export function counts(n, options = {}) {
  requireRule(
    Number.isInteger(n) && n >= 0 && n <= MAX,
    "Use up to 14 players.",
  );
  const size = Math.max(MIN, n);
  const mafia = Math.floor((size + 1) / 4);
  const vigilante = size >= 7 && options.vigilante === true ? 1 : 0;
  const tracker = size >= 9 && options.tracker === true ? 1 : 0;
  return {
    mafia,
    cop: 1,
    doctor: 1,
    villager: size - mafia - 2 - vigilante - tracker,
    vigilante,
    tracker,
  };
}

export function createGame() {
  return {
    phase: "lobby",
    turn: 0,
    round: 0,
    options: { vigilante: false, revealDead: true, tracker: false },
    players: [],
    winner: null,
    log: [],
    runoff: [],
    quietRounds: 0,
    nightLoss: false,
  };
}

function seat(id, name) {
  return {
    id,
    name,
    role: null,
    alive: true,
    ready: false,
    submitted: false,
    target: null,
    intel: [],
    traces: [],
    lastSave: null,
    spent: false,
  };
}

function find(g, id) {
  return g.players.find((p) => p.id === id);
}

function active(p) {
  return p.alive && p.role !== "villager" && !p.spent;
}

export function targets(g, id) {
  const p = find(g, id);
  if (!p?.alive) return [];
  if (g.phase === "vote") {
    return g.players
      .filter(
        (other) =>
          other.alive &&
          other !== p &&
          (!g.runoff.length || g.runoff.includes(other.id)),
      )
      .map((other) => other.id);
  }
  if (g.phase !== "night" || !active(p)) return [];
  return g.players
    .filter((other) => {
      if (!other.alive) return false;
      if (p.role === "doctor") return other.id !== p.lastSave;
      if (p.role === "mafia") return other.role !== "mafia";
      return other !== p;
    })
    .map((other) => other.id);
}

function progress(g) {
  const reveal = g.phase === "reveal";
  const due = reveal || g.phase === "night" || g.phase === "vote";
  const seats = due ? g.players.filter((p) => p.alive) : [];
  const waiting = seats
    .filter((p) => !(reveal ? p.ready : p.submitted))
    .map((p) => p.id);
  return { done: seats.length - waiting.length, total: seats.length, waiting };
}

function transition(g, phase, runoff = []) {
  g.phase = phase;
  g.turn++;
  g.runoff = runoff;
  for (const p of g.players) {
    p.submitted = false;
    p.target = null;
  }
}

function startNight(g) {
  g.nightLoss = false;
  g.round++;
  transition(g, "night");
}

function finishIfWon(g) {
  const alive = g.players.filter((p) => p.alive);
  const mafia = alive.filter((p) => p.role === "mafia").length;
  if (!mafia) g.winner = "town";
  else if (mafia * 2 >= alive.length) g.winner = "mafia";
  else if (g.quietRounds >= 3) g.winner = "draw";
  else return false;
  g.log.push(
    {
      town: "Town wins. No Mafia remain.",
      mafia: "Mafia wins. They equal or outnumber the rest of the town.",
      draw: "Draw. Three rounds passed with no eliminations.",
    }[g.winner],
  );
  transition(g, "ended");
  return true;
}

function resolveNight(g) {
  // Snapshot the living roster before resolving any effect. A Doctor can still
  // save, a Cop can report and a Vigilante can fire on their last night.
  const alive = g.players.filter((p) => p.alive);
  const mafia = alive.filter((p) => p.role === "mafia");
  const { leaders: marks } = leaders(
    mafia.map((p) => p.target),
    alive.filter((p) => p.role !== "mafia").map((p) => p.id),
  );
  const hits = new Set(marks.length === 1 ? marks : []);
  const vigilante = alive.find((p) => p.role === "vigilante");
  if (vigilante?.target) {
    vigilante.spent = true;
    hits.add(vigilante.target);
  }
  const doctor = alive.find((p) => p.role === "doctor");
  if (doctor) {
    doctor.lastSave = doctor.target;
    hits.delete(doctor.target);
  }
  const cop = alive.find((p) => p.role === "cop");
  if (cop?.target) {
    cop.intel.push({
      round: g.round,
      target: cop.target,
      mafia: find(g, cop.target).role === "mafia",
    });
  }
  // Observe the final choice before clearing ballots. A blocked or tied move
  // counts as activity. Passes, missing choices and decoys leave no trace.
  const tracker = alive.find((p) => p.role === "tracker");
  if (tracker?.target) {
    const watched = find(g, tracker.target);
    tracker.traces.push({
      round: g.round,
      target: watched.id,
      active: watched.submitted && watched.target !== null,
    });
  }
  // Seat order prevents the obituary from disclosing which attacker hit whom.
  const victims = alive.filter((p) => hits.has(p.id));
  for (const p of victims) p.alive = false;
  g.nightLoss = victims.length > 0;
  const news = victims.length
    ? victims.map((p) => p.name).join(" and ") +
      (victims.length > 1 ? " were" : " was") +
      " eliminated."
    : "Everyone survived.";
  g.log.push("Night " + g.round + " · " + news);
  if (!finishIfWon(g)) transition(g, "day");
}

function resolveVote(g) {
  const alive = g.players.filter((p) => p.alive);
  const { leaders: tied, totals } = leaders(
    alive.map((p) => p.target),
    alive.map((p) => p.id),
  );
  const label = "Day " + g.round + " · ";
  if (!g.runoff.length && tied.length > 1) {
    g.log.push(
      label +
        "Tie. Runoff between " +
        tied.map((id) => find(g, id).name).join(", ") +
        ".",
    );
    transition(g, "vote", tied);
    return;
  }
  const exiled = tied.length === 1 ? find(g, tied[0]) : null;
  if (exiled) {
    const n = totals[exiled.id];
    exiled.alive = false;
    g.log.push(
      label +
        exiled.name +
        " was voted out with " +
        n +
        (n === 1 ? " vote." : " votes."),
    );
  } else {
    g.log.push(
      label +
        (tied.length ? "Runoff tied." : "No votes cast.") +
        " Nobody was voted out.",
    );
  }
  g.quietRounds = g.nightLoss || exiled ? 0 : g.quietRounds + 1;
  if (!finishIfWon(g)) startNight(g);
}

// Hold the original roster and log until the narrator finishes the story.
// The private preview uses the exact resolver on a copy. Choices are frozen
// until the host releases the result, so no death is visible by inference.
function startStory(g) {
  const preview = structuredClone(g);
  resolveNight(preview);
  g.story = {
    startedAt: Date.now(),
    news: preview.log[g.log.length].split(" · ").slice(1).join(" · "),
  };
  g.phase = "story";
  g.turn++;
}

function advance(g, force, narrate) {
  requireRule(
    ["reveal", "night", "story", "day", "vote"].includes(g.phase),
    "There’s no round to advance.",
  );
  requireRule(
    force === true || !progress(g).waiting.length,
    "Some players haven’t checked in yet.",
  );
  if (g.phase === "reveal") startNight(g);
  else if (g.phase === "night" && narrate === true) startStory(g);
  else if (g.phase === "night" || g.phase === "story") {
    delete g.story;
    resolveNight(g);
  } else if (g.phase === "day") transition(g, "vote");
  else resolveVote(g);
}

function hostCommand(g, cmd, random) {
  if (cmd.type === "advance") return advance(g, cmd.force, cmd.narrate);
  if (cmd.type === "rematch") {
    requireRule(g.phase !== "lobby", "You’re already in the lobby.");
    const next = createGame();
    next.players = g.players.map((p) => seat(p.id, p.name));
    next.options = { ...next.options, ...g.options };
    next.turn = g.turn + 1;
    delete g.story;
    Object.assign(g, next);
    return;
  }
  requireRule(g.phase === "lobby", "Return to the lobby to change the table.");
  switch (cmd.type) {
    case "add": {
      requireRule(g.players.length < MAX, "This room already has 14 players.");
      const { id } = cmd;
      requireRule(
        typeof id === "string" &&
          /^[a-z][a-z0-9]{0,63}$/.test(id) &&
          id !== "host" &&
          !find(g, id),
        "This seat is unavailable.",
      );
      const name =
        typeof cmd.name === "string"
          ? cmd.name.trim().replace(/\s+/gu, " ")
          : "";
      requireRule(
        name &&
          [...name].length <= 32 &&
          !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name),
        "Enter a name up to 32 characters.",
      );
      const key = (s) => s.normalize("NFKC").toLowerCase();
      requireRule(
        !g.players.some((p) => key(p.name) === key(name)),
        "That name is taken. Try adding an initial.",
      );
      g.players.push(seat(id, name));
      return;
    }
    case "remove":
      requireRule(find(g, cmd.id), "That player has already left.");
      g.players = g.players.filter((p) => p.id !== cmd.id);
      return;
    case "options": {
      const next = { tracker: false, ...g.options };
      for (const key of ["vigilante", "revealDead", "tracker"]) {
        if (Object.hasOwn(cmd, key)) {
          requireRule(
            typeof cmd[key] === "boolean",
            "Choose a valid game option.",
          );
          next[key] = cmd[key];
        }
      }
      g.options = next;
      return;
    }
    case "deal": {
      requireRule(
        g.players.length >= MIN,
        "At least five players are needed to deal.",
      );
      const cards = shuffledDeck(counts(g.players.length, g.options), random);
      g.players.forEach((p, i) => {
        p.role = cards[i];
      });
      transition(g, "reveal");
      return;
    }
    default:
      throw new Error("Choose a host action.");
  }
}

export function apply(g, actor, cmd, random) {
  requireRule(cmd && typeof cmd.type === "string", "Choose a valid action.");
  if (actor === "host") {
    hostCommand(g, cmd, random);
  } else {
    const p = find(g, actor);
    requireRule(p, "This seat is no longer part of the game.");
    requireRule(p.alive, "You’re out. Watch the rest of the round.");
    if (cmd.type === "ready") {
      requireRule(g.phase === "reveal", "The role check has closed.");
      p.ready = true;
    } else if (cmd.type === "pick") {
      requireRule(
        g.phase === "night" || g.phase === "vote",
        "Choices are closed right now.",
      );
      requireRule(
        cmd.target === null || targets(g, actor).includes(cmd.target),
        "Choose an eligible player or pass.",
      );
      // Once a positive or negative check is known, changing the target
      // would let the Cop scan the entire table on a single night.
      requireRule(
        g.phase !== "night" ||
          p.role !== "cop" ||
          !p.target ||
          cmd.target === p.target,
        "You’ve already investigated someone tonight.",
      );
      p.submitted = true;
      p.target = cmd.target;
    } else {
      throw new Error("Choose a player action.");
    }
  }
  return g;
}

const pick = (p) => ({ id: p.id, target: p.target });

export function view(g, actor) {
  const host = actor === "host";
  const p = host ? null : find(g, actor);
  requireRule(host || p, "This seat is no longer part of the game.");
  const mafia = p?.role === "mafia";
  const allies = mafia
    ? g.players.filter((other) => other !== p && other.role === "mafia")
    : [];
  const everyone = host || g.phase === "lobby" || g.phase === "ended";
  // Only explicit public fields leave the engine. Copy nested arrays so the
  // same API is safe to use from a shared-device UI or server-side adapters.
  const result = {
    phase: g.phase,
    turn: g.turn,
    round: g.round,
    options: { tracker: false, ...g.options },
    counts: counts(g.players.length, g.options),
    players: g.players.map((other) => {
      const item = { id: other.id, name: other.name, alive: other.alive };
      if (
        everyone ||
        other === p ||
        allies.includes(other) ||
        (!other.alive && g.options.revealDead)
      ) {
        item.role = other.role;
      }
      return item;
    }),
    winner: g.winner,
    log: [...g.log],
    runoff: [...g.runoff],
    me: null,
  };
  if (host) {
    if (g.phase === "story") result.story = { ...g.story };
    result.progress = progress(g);
    result.actions = g.players.filter((other) => other.submitted).map(pick);
  } else {
    const choices = targets(g, p.id);
    const intel = p.intel.map((record) => ({ ...record }));
    if (
      p.role === "cop" &&
      p.target &&
      (g.phase === "night" || g.phase === "story")
    ) {
      intel.push({
        round: g.round,
        target: p.target,
        mafia: find(g, p.target).role === "mafia",
      });
    }
    result.me = {
      id: p.id,
      role: p.role,
      ready: p.ready,
      submitted: g.phase !== "story" && p.submitted,
      target: g.phase === "story" ? null : p.target,
      canAct: choices.length > 0,
      targets: choices,
      allies: allies.map((other) => other.id),
      teamPicks:
        p.alive && g.phase === "night"
          ? allies.filter((other) => other.alive && other.submitted).map(pick)
          : [],
      intel,
      spent: p.spent,
      traces: (p.traces ?? []).map((record) => ({ ...record })),
    };
  }
  return result;
}
