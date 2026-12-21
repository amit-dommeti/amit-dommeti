"use client";
import { useState, useEffect, useRef } from "react";
import {
  Plus,
  PlusCircle,
  Ticket,
  UsersRound,
  RotateCcw,
  X,
  CircleHelp,
  Check,
  Menu,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
  RefreshCw,
  ScanLine,
  Moon,
  Sun,
  Vote,
  Mic,
  Settings2,
  Smartphone,
  DoorOpen,
  KeyRound,
  Clock3,
  BookOpen,
  Play,
  Radio,
  Drama,
  Spade,
  Skull,
  WifiOff,
} from "lucide-react";
import { useRoom, token, cleanCode } from "../game/client";
import {
  IconLogo,
  MiniLogo,
  Wordmark,
  RolePage,
  How,
  Drawer,
  QR,
  Share,
  Deck,
  Portrait,
  Log,
  Handoff,
  Timer,
  Sound,
  roles,
  titleCase,
  Chip,
} from "./parts";

const nameOf = (g, id) => g.players.find((p) => p.id === id)?.name || "Pass";
const phaseLabel = (g) =>
  g.runoff.length
    ? "Runoff"
    : g.phase === "vote"
      ? "Day " + g.round + " vote"
      : titleCase[g.phase] +
        (["day", "night"].includes(g.phase) ? " " + g.round : "");
const copy = {
  reveal: [
    "Check your cards",
    "Look at your role in private. Once you’re ready, hide your card and set your phone down.",
  ],
  night: [
    "Night falls",
    "Keep your screens close. Make one quiet choice, then turn your phone face down.",
  ],
  day: [
    "Morning breaks",
    "Everyone, check your card for news. Now put your phones down. Who changed their story?",
  ],
  vote: [
    "Cast your votes",
    "Choose in private. You can change your vote until I close the ballot.",
  ],
  runoff: [
    "A split decision",
    "Tied players, take 15 seconds each to defend yourselves. Everyone gets one last vote.",
  ],
};
function Home({ c, info }) {
  return (
    <div className="start">
      <div className="city" aria-hidden="true">
        <img src="/poster.webp" alt="" fetchPriority="high" />
      </div>
      <div className="starttools">
        <Sound />
        <button className="plain how" onClick={() => info(null)}>
          <CircleHelp />
          How to play
        </button>
      </div>
      <div className="box">
        <Wordmark />
        <p className="tag">A game of lies. Played in person.</p>
        <div className="stats">
          <UsersRound />
          5–14 players
          <span /> <Mic />1 host
          <span />
          <Clock3 />
          15–45 min
        </div>
        <div className="homebuttons">
          {c.last && (
            <button
              className="resume"
              disabled={c.busy}
              onClick={() => c.openCode(c.last)}
            >
              <RotateCcw />
              Resume room {c.last}
            </button>
          )}
          <button
            disabled={c.busy}
            className="primary"
            onClick={() => c.host()}
          >
            <PlusCircle />
            {c.busy ? "Connecting…" : "Host a game"}
          </button>
          <button
            className="secondary"
            disabled={c.busy}
            onClick={() => c.openCode("")}
          >
            <Ticket />
            Join by code
          </button>
        </div>
        <div className="alt">
          <button
            className="text"
            disabled={c.busy}
            onClick={() => c.localMode("pass")}
          >
            <Smartphone />
            Pass one phone
          </button>
          <span />
          <button
            className="text"
            disabled={c.busy}
            onClick={() => c.localMode("practice")}
          >
            <Play />
            Try solo
          </button>
        </div>
      </div>
    </div>
  );
}
function Join({ c }) {
  const [name, setName] = useState(""),
    [code, setCode] = useState(c.invite);
  const recover = c.screen === "recover";
  return (
    <div className="start join">
      <div className="city" aria-hidden="true">
        <img src="/poster.webp" alt="" />
      </div>
      <div className="starttools">
        <button className="plain how" disabled={c.busy} onClick={c.home}>
          <ArrowLeft />
          Back
        </button>
      </div>
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
          recover ? c.claim() : c.join(code, name);
        }}
      >
        <MiniLogo />
        <h1>
          {recover
            ? "Switch devices"
            : c.invite
              ? "Take a seat"
              : "Join a game"}
        </h1>
        {c.invite ? (
          <div className="kicker">Room {code}</div>
        ) : (
          <label>
            Room code
            <input
              autoCapitalize="characters"
              value={code}
              onChange={(e) => setCode(cleanCode(e.target.value))}
              placeholder="6 characters"
              autoComplete="off"
              required
              spellCheck="false"
            />
          </label>
        )}
        {recover ? (
          <p>
            Only continue if the host showed you this private QR. This moves
            their chosen seat to this phone and disconnects the old one.
          </p>
        ) : (
          <label>
            What should we call you?
            <input
              autoCapitalize="words"
              autoComplete="off"
              placeholder="Your name"
              maxLength={24}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <button
          className="primary"
          disabled={c.busy || (!recover && (!name.trim() || code.length !== 6))}
        >
          {recover ? <KeyRound /> : <Ticket />}
          {c.busy ? "Connecting…" : recover ? "Move seat here" : "Join room"}
        </button>
        {!recover && (
          <p className="small">
            Everyone at the table will see this name. Stay in this browser to
            keep your seat.
          </p>
        )}
      </form>
    </div>
  );
}
function Settings({ c, game: g }) {
  return (
    <div className="settings">
      <div className="split">
        <h3>God mode</h3>
        <Settings2 />
      </div>
      {["vigilante", "tracker", "revealDead"].map((id) => (
        <button
          className="setting"
          key={id}
          role="switch"
          aria-checked={g.options[id]}
          disabled={c.busy}
          onClick={() => c.act({ type: "options", [id]: !g.options[id] })}
        >
          <span>
            <b>
              {id === "vigilante"
                ? "Vigilante"
                : id === "tracker"
                  ? "Tracker"
                  : "Reveal roles on elimination"}
            </b>
            <small>
              {id === "vigilante"
                ? g.players.length >= 7
                  ? "One shot. Replaces a Villager."
                  : "Activates with 7 or more players."
                : id === "tracker"
                  ? g.players.length >= 9
                    ? "Checks activity. Replaces a Villager."
                    : "Activates with 9 or more players."
                  : "Show the table who went out."}
            </small>
          </span>
          <i className="switch" />
        </button>
      ))}
      <small>Cop and Doctor are always in the deal.</small>
    </div>
  );
}
function Roster({ g, person, showRoles = false, remove, replace, select }) {
  return (
    <ul className="roster">
      {g.players.map((p, i) => {
        const secret =
          (showRoles ||
            g.phase === "ended" ||
            (!p.alive && g.options.revealDead)) &&
          p.role;
        const pending = g.progress?.waiting.includes(p.id);
        return (
          <li className={p.alive ? "" : "out"} key={p.id}>
            {secret ? (
              <Portrait role={p.role} />
            ) : (
              <span className="initial">
                {p.alive ? Array.from(p.name)[0].toUpperCase() : <Skull />}
              </span>
            )}
            <div className="grow">
              <b>
                {p.name}
                {person === p.id && p.name !== "You" ? " (you)" : ""}
              </b>
              {secret && (
                <small style={{ color: roles[p.role].color }}>
                  {roles[p.role].name}
                </small>
              )}
            </div>
            {!p.alive && <small>Out</small>}
            {pending && showRoles && <small>Waiting</small>}
            {remove && (
              <button
                className="circle"
                aria-label={"Remove " + p.name}
                onClick={() => remove(p)}
              >
                <X />
              </button>
            )}
            {replace && (
              <button className="smallbutton" onClick={() => replace(p)}>
                <ScanLine />
                Move
              </button>
            )}
            {select && (
              <button className="smallbutton" onClick={() => select(p)}>
                {pending ? "Take turn" : "View card"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
function Lobby({ c, g, host, open, info }) {
  const n = g.players.length;
  const [name, setName] = useState("");
  const pass = c.mode === "pass";
  async function add(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const success = await c.act({ type: "add", name, id: "p" + token() });
    if (success) {
      setName("");
      document.getElementById("localname")?.focus();
    }
  }
  const deck = <Deck game={g} info={info} />;
  const seats = (
    <div>
      <div className="split">
        <h3>At the table</h3>
        <Chip>{n} / 14</Chip>
      </div>
      {n ? (
        <Roster
          g={g}
          person={g.me?.id}
          remove={host ? (p) => open("remove", p) : null}
        />
      ) : (
        <p className="muted">
          {pass
            ? "Add a name for each player."
            : "Waiting for the first player…"}
        </p>
      )}
    </div>
  );
  return (
    <>
      <div className="roomtitle">
        <div>
          <div className="kicker">
            {pass
              ? "One phone · In person"
              : host
                ? "Host · God mode"
                : "Room " + c.packet.code}
          </div>
          <h1>{host ? "The lobby" : "You’re in"}</h1>
        </div>
        <span className="alive">
          <UsersRound />
          {n} {n === 1 ? "player" : "players"}
        </span>
      </div>
      <div className="columns">
        <section className="panel stack">
          {host && !pass ? (
            <Share code={c.packet.code} zoom={(url) => open("zoom", url)} />
          ) : pass ? (
            <form className="stack" onSubmit={add}>
              <label>
                Add players
                <div className="inline">
                  <input
                    id="localname"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Player name"
                    autoComplete="off"
                    maxLength={24}
                  />
                  <button
                    className="primary"
                    disabled={n >= 14 || !name.trim()}
                  >
                    <Plus />
                    Add
                  </button>
                </div>
              </label>
              <small>
                One phone, passed around the group. Keep this tab open. Only the
                narrator should use God mode.
              </small>
            </form>
          ) : (
            <div className="welcome">
              <IconLogo />
              <h2>{nameOf(g, g.me.id)}</h2>
              <p>
                Your card arrives when the host deals. Don’t show anyone your
                screen.
              </p>
            </div>
          )}
          {host && (
            <small className="centered">
              The host narrates and sits out of the deal.
            </small>
          )}
          {deck}
          {host && <Settings c={c} game={g} />}
        </section>
        <section className="panel stack">
          {seats}
          {!host && (
            <p className="waiting">
              <Radio />
              Waiting for the host to deal
            </p>
          )}
        </section>
      </div>
      {host && (
        <div className="sticky">
          <button
            className="primary"
            disabled={n < 5 || c.busy}
            onClick={() => (pass ? open("setpin") : c.act({ type: "deal" }))}
          >
            <Drama />
            {n < 5
              ? "Need " + (5 - n) + " more " + (n === 4 ? "player" : "players")
              : "Deal " + n + " roles"}
          </button>
        </div>
      )}
    </>
  );
}
function News({ g }) {
  if (!g.log.length) return null;
  const news = g.log[g.log.length - 1].split(" · ");
  return (
    <div className="news">
      <div className="kicker">{news.length > 1 ? news[0] : "Table news"}</div>
      <p>{news.length > 1 ? news.slice(1).join(" · ") : news[0]}</p>
    </div>
  );
}
function HostPanel({ g, c, open }) {
  const stage = g.runoff.length ? "runoff" : g.phase,
    [title, line] = copy[stage];
  const { done, total, waiting } = g.progress;
  const pass = c.mode === "pass";
  const next = {
    reveal: "Begin night",
    night: "Start morning story",
    day: "Open voting",
    vote: "Close voting",
  }[g.phase];
  const Icon = { reveal: EyeOff, night: Moon, day: Sun, vote: Vote }[g.phase];
  return (
    <section className="stack panel hostpanel">
      <div className="cue">
        <Icon />
        <div className="kicker">Read aloud</div>
        <h2>{title}</h2>
        <p>
          {pass && g.phase !== "day"
            ? "Take the phone when you see your name. Keep your card close and hide it before you pass it on."
            : line}
        </p>
      </div>
      {g.phase === "day" ? (
        <Timer />
      ) : (
        <div className="progress">
          <div className="split">
            <b>{waiting.length ? "Checking in" : "Everyone’s ready"}</b>
            <b>
              {done} / {total}
            </b>
          </div>
          <div className="bar">
            <i style={{ width: (total ? (100 * done) / total : 0) + "%" }} />
          </div>
          {waiting.length > 0 && (
            <small>
              Waiting for {waiting.map((id) => nameOf(g, id)).join(", ")}
            </small>
          )}
        </div>
      )}
      {pass && g.phase === "day" && (
        <button className="secondary" onClick={() => c.act({ type: "brief" })}>
          <Smartphone />
          Pass for morning updates
        </button>
      )}
      {pass && waiting.length > 0 && (
        <button
          className="primary"
          onClick={() => c.act({ type: "seat", id: waiting[0] })}
        >
          <Smartphone />
          Pass to {nameOf(g, waiting[0])}
        </button>
      )}
      {waiting.length ? (
        <button
          disabled={c.busy}
          className="secondary"
          onClick={() => open("force")}
        >
          <Clock3 />
          {next} early
        </button>
      ) : (
        <button
          disabled={c.busy}
          className="primary"
          onClick={() => c.act({ type: "advance", narrate: true })}
        >
          {next}
        </button>
      )}
      <button className="text" onClick={() => open("god")}>
        <EyeOff />
        God mode · Private
      </button>
    </section>
  );
}
function Secrets({ g }) {
  const me = g.me;
  if (!me) return null;
  return (
    <>
      {!!me.allies.length && (
        <div className="clues">
          <b>Your crew</b>
          {me.allies.map((id) => {
            const p = g.players.find((p) => p.id === id),
              choice = me.teamPicks.find((t) => t.id === id);
            return (
              <div key={id}>
                {p.name}
                {!p.alive
                  ? " · Out"
                  : choice
                    ? " · " + nameOf(g, choice.target)
                    : g.phase === "night"
                      ? " · Thinking"
                      : ""}
              </div>
            );
          })}
        </div>
      )}
      {!!me.intel.length && (
        <div className="clues">
          <b>Investigation notes</b>
          {me.intel.map((i) => (
            <div key={i.round}>
              Night {i.round} · {nameOf(g, i.target)} ·{" "}
              <strong>{i.mafia ? "Mafia" : "Not Mafia"}</strong>
            </div>
          ))}
        </div>
      )}
      {!!me.traces?.length && (
        <div className="clues">
          <b>Surveillance notes</b>
          {me.traces.map((i) => (
            <div key={i.round}>
              Night {i.round} · {nameOf(g, i.target)} ·{" "}
              <strong>{i.active ? "Used a power" : "No power used"}</strong>
            </div>
          ))}
        </div>
      )}
      {me.spent && <div className="clues">Your one shot is spent.</div>}
    </>
  );
}
function PlayerPanel({ g, c, open }) {
  const m = g.me,
    phase = g.phase,
    alive = g.players.find((p) => p.id === m.id).alive;
  const ready =
    (phase === "reveal" ? m.ready : m.submitted) || !alive || phase === "day";
  const usable = alive && phase !== "day";
  const next =
    phase === "reveal"
      ? "Begin night"
      : phase === "night"
        ? "Reveal morning"
        : phase === "day"
          ? "Open voting"
          : "Count votes";
  const h = c.busy
    ? "Saving…"
    : c.packet.briefing
      ? "Morning update"
      : !alive
        ? "You’re out"
        : phase === "day"
          ? "Talk it out"
          : phase === "reveal"
            ? ready
              ? "Card hidden"
              : "Your secret role"
            : ready
              ? "Choice saved"
              : phase === "vote"
                ? g.runoff.length
                  ? "Runoff vote"
                  : "Your vote"
                : "Your night turn";
  return (
    <section className="panel stack playerpanel">
      {c.mode === "pass" ? (
        <h2 className="centered">Pass to {nameOf(g, m.id)}</h2>
      ) : (
        <div className="private">
          <LockKeyhole />
          {nameOf(g, m.id)} · Private
        </div>
      )}
      <button
        disabled={c.busy}
        className={"cardback " + (ready ? "checked" : "")}
        onClick={() => open(usable ? "turn" : "peek")}
      >
        <div className="corner">
          <Spade />
        </div>
        <div className="corner last">
          <Spade />
        </div>
        <div className="sigil">{ready ? <Check /> : <IconLogo />}</div>
        <h2>{h}</h2>
        <span>
          {c.busy
            ? "Keep this screen open"
            : usable
              ? ready
                ? phase === "reveal"
                  ? "See my card"
                  : "Review my choice"
                : c.mode === "pass"
                  ? "I’m " + nameOf(g, m.id) + " · Reveal"
                  : "Tap to reveal"
              : "See my card"}
        </span>
      </button>
      <p className="small centered">
        {!alive
          ? "Watch in silence. Don’t give any clues."
          : phase === "day"
            ? "Check your card privately for updates. Share your suspicions out loud."
            : ready
              ? "Put your phone face down. You’re all set."
              : "Shield your screen. Your card hides if you switch apps."}
      </p>
      {usable && !c.busy && phase !== "reveal" && (
        <button className="text" onClick={() => open("peek")}>
          <Eye />
          Review my role
        </button>
      )}
      {c.mode === "practice" && ready && (
        <button className="primary" onClick={() => c.act({ type: "advance" })}>
          <Play />
          {next}
        </button>
      )}
      {c.mode === "pass" &&
        phase === "night" &&
        m.role === "cop" &&
        m.submitted &&
        m.target && (
          <button className="primary" onClick={() => c.act({ type: "passed" })}>
            <EyeOff />
            Hide &amp; pass
          </button>
        )}
      {c.mode === "pass" && (
        <button
          className="secondary"
          onClick={() => c.act({ type: "seat", id: "host" })}
        >
          <EyeOff />
          Return to narrator
        </button>
      )}
    </section>
  );
}
function Turn({ g, c, peek, hide, onGuess, lastGuess }) {
  const m = g.me,
    night = g.phase === "night",
    vote = g.phase === "vote";
  const [choice, pick] = useState(
    m.submitted ? m.target || lastGuess || null : undefined,
  );
  const [seconds, tick] = useState(40),
    deadline = useRef(Date.now() + 40000);
  useEffect(() => {
    const interval = setInterval(() => {
      const sec = Math.ceil((deadline.current - Date.now()) / 1000);
      if (sec <= 0) {
        clearInterval(interval);
        hide();
      } else tick(sec);
    }, 500);
    return () => clearInterval(interval);
  }, []);
  const role = m.role;
  const guess = night && !m.canAct && !peek;
  const candidates = guess
    ? g.players.filter((p) => p.alive && p.id !== m.id).map((p) => p.id)
    : m.targets;
  const prompt = vote
    ? "Who should go?"
    : guess
      ? "Who’s your suspect?"
      : {
          mafia: "Choose a target",
          vigilante: "Use your one shot?",
          cop: "Who will you investigate?",
          tracker: "Who will you watch?",
          doctor: "Who will you protect?",
        }[role];
  async function confirm() {
    const result = c.act(
      g.phase === "reveal"
        ? { type: "ready" }
        : { type: "pick", target: guess ? null : choice },
    );
    if (night && role === "cop" && choice) {
      // A blur while submitting still closes the sheet. Never reopen it
      // asynchronously when the screen may already be visible to others.
      await result;
      return;
    }
    hide();
    if ((await result) && guess && !peek) onGuess(choice);
  }
  const report =
    !peek &&
    night &&
    role === "cop" &&
    m.intel.find((i) => i.round === g.round);
  if (report)
    return (
      <div className="stack centered report">
        <div className="identity">
          <Portrait role="cop" />
          <span className="kicker">Private · Night {g.round}</span>
        </div>
        <div className="finding">
          <h3>{nameOf(g, report.target)}</h3>
          <h2 style={{ color: report.mafia ? "#ff846b" : "#a7dec7" }}>
            {report.mafia ? "Mafia" : "Not Mafia"}
          </h2>
        </div>
        <p className="small">
          Investigation locked for tonight. Only you see this result on your
          card.
        </p>
        <button
          className="primary"
          onClick={() => {
            hide();
            if (c.mode === "pass") c.act({ type: "passed" });
          }}
        >
          <EyeOff />
          {c.mode === "pass" ? "Hide & pass" : "Hide result"}
        </button>
        <small>Hides in {seconds}s of inactivity</small>
      </div>
    );
  const blocked =
    role === "doctor" && night
      ? g.players.find((p) => p.alive && !m.targets.includes(p.id))
      : null;
  return (
    <div
      className="stack"
      onPointerDown={() => (deadline.current = Date.now() + 40000)}
    >
      {peek || g.phase === "reveal" ? (
        <RolePage role={role}>
          <Secrets g={g} />
        </RolePage>
      ) : (
        <>
          <div className="identity">
            <Portrait role={role} />
            <div>
              <div className="kicker" style={{ color: roles[role].color }}>
                {roles[role].name}
              </div>
              <h3>{prompt}</h3>
            </div>
          </div>
          <p className="small">
            {vote
              ? g.runoff.length
                ? "Choose a tied leader. A second tie means no one leaves."
                : "Most votes goes out. You cannot vote for yourself."
              : guess
                ? "This guess is private. It won’t change the result."
                : roles[role].power}
          </p>
          {blocked && (
            <small>
              You protected {blocked.name} last night. Choose someone else.
            </small>
          )}
          <Secrets g={g} />
          <div className="picks">
            {[...candidates, null].map((id) => (
              <button
                className="choice"
                aria-pressed={choice === id}
                key={id || "_"}
                onClick={() => pick(id)}
              >
                {id === null
                  ? role === "vigilante" && night && !m.spent
                    ? "Save shot"
                    : "Pass"
                  : id === m.id
                    ? "Myself"
                    : /^(pass|myself|save shot)$/i.test(nameOf(g, id))
                      ? "Player · " + nameOf(g, id)
                      : nameOf(g, id)}
                {choice === id && <Check />}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="stickdraw">
        {!peek && (
          <button
            className="primary"
            disabled={c.busy || (g.phase !== "reveal" && choice === undefined)}
            onClick={confirm}
          >
            <EyeOff />
            {c.busy
              ? "Saving…"
              : g.phase === "reveal"
                ? "Hide card · I’m ready"
                : vote
                  ? "Cast vote & hide"
                  : night && role === "cop" && choice
                    ? "Investigate & see result"
                    : "Confirm & hide"}
          </button>
        )}
        {peek && (
          <button
            className="secondary"
            onClick={() => {
              hide();
              if (c.packet.briefing) c.act({ type: "brief" });
            }}
          >
            <EyeOff />
            {c.packet.briefing ? "Hide & pass" : "Hide card"}
          </button>
        )}
        <small>Hides in {seconds}s of inactivity</small>
      </div>
    </div>
  );
}
function Finale({ g, c, host, hunches }) {
  return (
    <section className="panel stack final">
      <div className="art">
        <Portrait
          role={
            g.winner === "town"
              ? "villager"
              : g.winner === "mafia"
                ? "mafia"
                : "host"
          }
        />
        <div>
          <div className="kicker">
            After {g.round} {g.round === 1 ? "night" : "nights"}
          </div>
          <h2>
            {g.winner === "mafia"
              ? "Mafia win"
              : g.winner === "town"
                ? "Town wins"
                : "A draw"}
          </h2>
        </div>
      </div>
      <p>{g.log.at(-1)}</p>
      {g.log.length > 1 && <p className="small">{g.log.at(-2)}</p>}
      {hunches.length > 0 && (
        <div className="clues">
          <b>Your hunches</b>
          {hunches.map(([round, id]) => (
            <p key={round}>
              Night {round} · {nameOf(g, id)} was{" "}
              {roles[g.players.find((p) => p.id === id)?.role]?.name}
            </p>
          ))}
        </div>
      )}
      {host || c.mode === "practice" ? (
        <button className="primary" onClick={() => c.act({ type: "rematch" })}>
          <RotateCcw />
          {c.mode === "practice"
            ? "Play another round"
            : "Rematch with this table"}
        </button>
      ) : (
        <div className="waiting">The host can start a rematch.</div>
      )}
      <button className="text" onClick={c.home}>
        Back to home
      </button>
    </section>
  );
}
function Story({ g, c, host }) {
  const [covered, cover] = useState(false);
  const started = g.story?.startedAt;
  const seconds = () =>
    Math.max(0, Math.min(60, Math.ceil((started + 60000 - Date.now()) / 1000)));
  const [left, tick] = useState(() => (host ? seconds() : 0));
  useEffect(() => {
    if (!host) return;
    const id = setInterval(() => tick(seconds()), 300);
    function shield() {
      cover(true);
    }
    window.addEventListener("blur", shield);
    document.addEventListener("visibilitychange", shield);
    return () => {
      clearInterval(id);
      window.removeEventListener("blur", shield);
      document.removeEventListener("visibilitychange", shield);
    };
  }, [host, started]);
  return (
    <section className="storyscreen stack">
      <div className="art">
        <Portrait role="host" />
        <div>
          <span className="kicker">Morning · Day {g.round}</span>
          <h2>{host ? "Tell the story" : "Phones down"}</h2>
        </div>
      </div>
      {host ? (
        <div className="panel stack">
          <div className="split">
            <span className="private">
              <LockKeyhole />
              Narrator only
            </span>
            <strong className="storyclock">
              <Clock3 />
              {left === 60 ? "1:00" : "0:" + String(left).padStart(2, "0")}
            </strong>
          </div>
          {covered ? (
            <button className="secondary" onClick={() => cover(false)}>
              <Eye />
              View private outcome
            </button>
          ) : (
            <div className="storynews">
              <p>{g.story.news}</p>
              <button className="text" onClick={() => cover(true)}>
                <EyeOff />
                Cover outcome
              </button>
            </div>
          )}
          <p className="small">
            {left
              ? "Keep the ending a secret until the punchline. The clock is only a guide."
              : "Finish your story at your own pace. The table is still waiting."}
          </p>
          <button
            className="primary"
            disabled={c.busy}
            onClick={() => c.act({ type: "advance" })}
          >
            <Sun />
            Reveal to table
          </button>
        </div>
      ) : (
        <div className="panel stack centered">
          <h3>Listen to the narrator.</h3>
          <p>
            The night is over. Look up and listen to what happened. The news
            will appear here when the story ends.
          </p>
        </div>
      )}
    </section>
  );
}
function Playing({ g, c, host, open, info, hunches }) {
  if (g.phase === "story") return <Story g={g} c={c} host={host} />;
  const practice = c.mode === "practice",
    pass = c.mode === "pass";
  return (
    <>
      <div className="roomtitle">
        <div>
          <div className="kicker">
            {practice
              ? "Practice · " + (g.players.length - 1) + " bots"
              : pass && !host
                ? "Private turn"
                : host
                  ? "Host · God mode"
                  : "Room " + c.packet.code}
          </div>
          <h1>{phaseLabel(g)}</h1>
        </div>
        <span className="alive">
          <UsersRound />
          {g.players.filter((p) => p.alive).length} alive
        </span>
      </div>
      <div className="columns">
        <div className="stack">
          {g.phase !== "ended" && <News g={g} />}
          {g.phase === "ended" ? (
            <Finale c={c} g={g} host={host} hunches={hunches} />
          ) : host ? (
            <HostPanel g={g} c={c} open={open} />
          ) : (
            <PlayerPanel g={g} c={c} open={open} />
          )}
        </div>
        {(!pass || host) && (
          <div className="stack panel">
            <div>
              <h3>{g.phase === "ended" ? "All roles" : "At the table"}</h3>
              <Roster
                g={g}
                person={g.me?.id}
                select={
                  pass && g.phase !== "ended"
                    ? (p) => c.act({ type: "seat", id: p.id })
                    : null
                }
              />
            </div>
            <Deck game={g} info={info} />
            <Log game={g} />
          </div>
        )}
      </div>
    </>
  );
}
function Pin({ c, setup }) {
  const [digits, set] = useState(""),
    [bad, warn] = useState(false);
  const [reset, recheck] = useState(false);
  function key(k) {
    warn(false);
    if (k === "Clear") set("");
    else if (k === "Delete") set(digits.slice(0, -1));
    else if (digits.length < 4) set(digits + k);
  }
  return (
    <div className="stack centered">
      {!setup && (
        <>
          <LockKeyhole />
          <h2>Back to the host</h2>
        </>
      )}
      <p>
        {setup
          ? "Make up four digits for this game. Only the narrator should know them."
          : "Hand the phone to the narrator to unlock the table."}
      </p>
      <div className="pins" aria-label={digits.length + " digits entered"}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={digits.length > i ? "filled" : ""} />
        ))}
      </div>
      {bad && (
        <p className="danger" role="alert">
          That PIN didn’t match. Try again.
        </p>
      )}
      <div className="keypad">
        {[
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "Clear",
          "0",
          "Delete",
        ].map((k) => (
          <button key={k} onClick={() => key(k)}>
            {k}
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={digits.length !== 4}
        onClick={() => {
          if (setup) c.act({ type: "deal", pin: digits });
          else if (!c.unlock(digits)) {
            warn(true);
            set("");
          }
        }}
      >
        {setup ? "Set PIN & deal" : "Unlock table"}
      </button>
      {!setup && (
        <button
          className="text"
          onClick={() => {
            if (!reset) recheck(true);
            else {
              try {
                sessionStorage.removeItem("alibi-table:pass");
              } catch {}
              c.home();
            }
          }}
        >
          {reset ? "Confirm · Erase the game" : "Forgot PIN? End game"}
        </button>
      )}
      {setup && (
        <small>
          Keep this tab open. This screen lock helps with accidental peeks. Use
          separate phones for private seats.
        </small>
      )}
    </div>
  );
}
function God({ g }) {
  return (
    <div className="stack">
      <p className="small">
        Private to the narrator. Hide before showing the table.
      </p>
      <Roster g={g} showRoles />
      {!!g.actions.length && (
        <div>
          <h3>Sealed choices</h3>
          {g.actions.map((a) => (
            <div className="split actionline" key={a.id}>
              <span>{nameOf(g, a.id)}</span>
              <b>{nameOf(g, a.target)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export default function Table() {
  const c = useRoom(),
    [sheet, setSheet] = useState(null),
    [guesses, setGuesses] = useState({});
  const g = c.packet?.game,
    host = c.packet?.host,
    code = c.packet?.code;
  const roundKey = g?.me ? "hunch-" + code + "-" + g.me.id : null;
  const hide = () => setSheet(null);
  const open = (kind, data = null) =>
    setSheet({ kind, data, turn: g?.turn, owner: g?.me?.id });
  const info = (id) => open("info", id);
  const kind = sheet?.kind,
    data = sheet?.data;
  const secret = ["turn", "peek", "god", "transfer", "setpin"].includes(kind);
  useEffect(() => {
    hide();
    if (!g || g.phase === "lobby" || g.phase === "reveal") setGuesses({});
    window.scrollTo(0, 0);
  }, [c.screen, g?.turn, g?.me?.id]);
  useEffect(() => {
    if (c.err && secret) hide();
  }, [c.err]);
  useEffect(() => {
    if (kind !== "god") return;
    const timer = setTimeout(hide, 40000);
    return () => clearTimeout(timer);
  }, [kind]);
  useEffect(() => {
    if (!roundKey || c.mode === "pass") return;
    try {
      if (g.phase === "lobby" || g.phase === "reveal")
        sessionStorage.removeItem(roundKey);
      else {
        const entry = JSON.parse(sessionStorage.getItem(roundKey));
        if (
          entry?.turn <= g.turn &&
          entry.round <= g.round &&
          entry.members === g.players.map((p) => p.id).join()
        )
          setGuesses(entry.guesses);
      }
    } catch {}
  }, [roundKey, g?.turn]);
  function guess(id) {
    if (c.mode === "pass") return;
    const next = { ...guesses, [g.round]: id };
    setGuesses(next);
    try {
      sessionStorage.setItem(
        roundKey,
        JSON.stringify({
          members: g.players.map((p) => p.id).join(),
          turn: g.turn,
          round: g.round,
          guesses: next,
        }),
      );
    } catch {}
  }
  async function replace(p) {
    const ticket = token();
    if (await c.act(null, "issue", { ticket, id: p.id }))
      open("transfer", {
        url: location.origin + "/?room=" + code + "#" + ticket,
        name: p.name,
      });
  }
  const confirm = (title, desc, label, action) => (
    <Drawer title={title} hide={hide}>
      <div className="stack">
        <p>{desc}</p>
        <button
          className="primary"
          disabled={c.busy}
          onClick={async () => {
            hide();
            await action();
          }}
        >
          {label}
        </button>
        <button className="text" onClick={hide}>
          Cancel
        </button>
      </div>
    </Drawer>
  );
  const error = c.err && (
    <button role="alert" className="error" onClick={() => c.setErr("")}>
      {c.err}
      <X />
    </button>
  );
  if (c.locked)
    return (
      <main className="room">
        <div className="panel pinlock">
          <Pin c={c} setup={false} />
        </div>
      </main>
    );
  return (
    <main>
      {c.screen === "home" ? (
        <Home c={c} info={info} />
      ) : c.screen === "room" && g ? (
        <div className="room">
          <header>
            <MiniLogo />
            <div className="row">
              {c.mode === "live" ? (
                <button
                  className={"connect " + (c.net !== "live" ? "retry" : "")}
                  onClick={c.retry}
                >
                  {c.net === "live" ? <Radio /> : <WifiOff />}
                  {c.net === "live" ? code : "Reconnecting"}
                </button>
              ) : (
                <Chip>{c.mode === "pass" ? "Shared phone" : "Solo"}</Chip>
              )}
              <button
                className="circle"
                aria-label="How to play"
                onClick={() => info(null)}
              >
                <CircleHelp />
              </button>
              {(host || c.mode !== "pass") && (
                <button
                  className="circle"
                  aria-label="Room menu"
                  onClick={() => open("menu")}
                >
                  <Menu />
                </button>
              )}
            </div>
          </header>
          {c.net === "retry" && (
            <button className="reconnect" onClick={c.retry}>
              <RefreshCw />
              Reconnecting · Tap to retry now
            </button>
          )}
          {g.phase === "lobby" ? (
            <Lobby c={c} g={g} host={host} open={open} info={info} />
          ) : (
            <Playing
              g={g}
              c={c}
              host={host}
              open={open}
              info={info}
              hunches={Object.entries(guesses).filter((x) => x[1])}
            />
          )}
        </div>
      ) : (
        <Join c={c} />
      )}
      {kind === "info" && (
        <Drawer title="How to play" hide={hide}>
          <How hide={hide} first={data} />
        </Drawer>
      )}
      {kind === "zoom" && (
        <Drawer title="Scan to join" hide={hide}>
          <div className="centered stack">
            <QR url={data} />
            <div className="code">{code}</div>
          </div>
        </Drawer>
      )}
      {g && (
        <>
          {kind === "setpin" && (
            <Drawer title="Set a narrator PIN" secret hide={hide}>
              <Pin c={c} setup />
            </Drawer>
          )}
          {kind === "menu" && (
            <Drawer title="Room menu" hide={hide}>
              <div className="menu stack">
                <button className="secondary" onClick={() => info(null)}>
                  <BookOpen />
                  Rule book & roles
                </button>
                {c.mode === "practice" && (
                  <button className="secondary" onClick={() => open("learn")}>
                    <Drama />
                    Practice a role
                  </button>
                )}
                {host && c.mode === "live" && (
                  <button className="secondary" onClick={() => open("move")}>
                    <KeyRound />
                    Move a seat to another phone
                  </button>
                )}
                {host && g.phase !== "lobby" && (
                  <button className="secondary" onClick={() => open("reset")}>
                    <RotateCcw />
                    Back to lobby
                  </button>
                )}
                <button className="secondary" onClick={c.home}>
                  <DoorOpen />
                  Home · Keep my game
                </button>
                {c.mode === "live" ? (
                  host ? (
                    <button
                      className="text danger"
                      onClick={() => open("close")}
                    >
                      Close room for everyone
                    </button>
                  ) : (
                    g.phase === "lobby" && (
                      <button
                        className="text danger"
                        onClick={() => open("leave")}
                      >
                        Leave this table
                      </button>
                    )
                  )
                ) : (
                  <button className="text danger" onClick={() => open("fresh")}>
                    End this local game
                  </button>
                )}
                <small>
                  {c.mode === "live"
                    ? "Reopen the link in this browser to resume. Active games keep your seat even if you leave this screen."
                    : "This game stays in this tab. Return from the home screen before closing it."}
                </small>
              </div>
            </Drawer>
          )}
          {kind === "learn" && (
            <Drawer title="Practice a role" hide={hide}>
              <div className="stack">
                <p>
                  Start a fresh practice game. Choose a card to learn its power.
                </p>
                <div className="picks learn">
                  {Object.entries(roles)
                    .filter(([id]) => id !== "host")
                    .map(([id, r]) => (
                      <button
                        className="choice"
                        key={id}
                        onClick={() => {
                          hide();
                          c.localMode("practice", true, id);
                        }}
                      >
                        <Portrait role={id} />
                        {r.name}
                      </button>
                    ))}
                </div>
              </div>
            </Drawer>
          )}
          {kind === "move" && (
            <Drawer title="Move a seat" hide={hide}>
              <div className="stack">
                <p>
                  Show a private, one-use QR to the right player. Their original
                  phone will lose access.
                </p>
                <Roster
                  g={{
                    ...g,
                    players: [
                      ...g.players,
                      { id: "host", name: "Host · All secrets", alive: true },
                    ],
                  }}
                  replace={(p) =>
                    p.id === "host" ? open("hostTransfer", p) : replace(p)
                  }
                />
                {error}
              </div>
            </Drawer>
          )}
          {kind === "hostTransfer" &&
            confirm(
              "Move host controls?",
              "The new host will see every card and control the game. Only scan with your replacement device.",
              "Make private host QR",
              () => replace(data),
            )}
          {kind === "transfer" && (
            <Drawer secret hide={hide} title="Private recovery">
              <Handoff {...data} />
            </Drawer>
          )}
          {kind === "fresh" &&
            confirm(
              "End this game?",
              "This clears the roles and players from this tab.",
              "End local game",
              () => {
                try {
                  sessionStorage.removeItem("alibi-table:" + c.mode);
                } catch {}
                c.home();
              },
            )}
          {kind === "reset" &&
            confirm(
              "Return to lobby?",
              "This clears the deal and keeps the group together for a new game.",
              "Return to lobby",
              () => c.act({ type: "rematch" }),
            )}
          {kind === "close" &&
            confirm(
              "Close this room?",
              "This ends the game for everyone and removes the room. Its code will stop working.",
              "Close room",
              () => c.act(null, "close"),
            )}
          {kind === "leave" &&
            confirm(
              "Leave this table?",
              "Your seat will be removed. You can join again before the deal.",
              "Leave table",
              () => c.act(null, "leave"),
            )}
          {kind === "remove" &&
            confirm(
              "Remove player?",
              "Remove " + data.name + " from this lobby?",
              "Remove player",
              () => c.act({ type: "remove", id: data.id }),
            )}
          {kind === "force" &&
            g.progress &&
            confirm(
              "Continue early?",
              g.progress.waiting.map((id) => nameOf(g, id)).join(", ") +
                (g.phase === "reveal"
                  ? " may not have seen their role yet. They can still check it during the game."
                  : " will pass if they haven’t submitted by the time this turn closes."),
              "Continue early",
              () => c.act({ type: "advance", force: true, narrate: true }),
            )}
          {kind === "god" && host && sheet.turn === g.turn && (
            <Drawer secret title="God mode" hide={hide}>
              <God g={g} />
            </Drawer>
          )}
          {(kind === "turn" || kind === "peek") &&
            sheet.turn === g.turn &&
            sheet.owner === g.me?.id &&
            g.me?.role && (
              <Drawer secret title={nameOf(g, g.me.id)} hide={hide}>
                <Turn
                  key={g.turn}
                  g={g}
                  c={c}
                  peek={kind === "peek"}
                  hide={hide}
                  onGuess={guess}
                  lastGuess={g.phase === "night" ? guesses[g.round] : null}
                />
              </Drawer>
            )}
        </>
      )}
      {!sheet && error}
    </main>
  );
}
