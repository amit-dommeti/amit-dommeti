import { useState, useRef, useEffect } from "react";
import {
  Check,
  X,
  Clock3,
  EyeOff,
  UsersRound,
  ChevronDown,
  Moon,
  Sun,
  Vote,
  Play,
  RotateCcw,
  Pause,
  Copy,
  Share2,
  Maximize2,
  ScrollText,
  Volume2,
  VolumeX,
} from "lucide-react";
import { qrSVG } from "../game/qr.mjs";
export const roles = {
  mafia: {
    name: "Mafia",
    side: "Mafia",
    color: "#ff7255",
    power:
      "Choose one person to eliminate each night. Match your crew’s picks. A tie means nobody is hit.",
    goal: "Reach equal numbers with the town, or outnumber them.",
  },
  cop: {
    name: "Cop",
    side: "Town",
    color: "#89b7df",
    power:
      "Investigate one person each night. Confirm to see Mafia or Not Mafia immediately. You can’t change your mind after seeing the result.",
    goal: "Help the town vote out every Mafia member.",
  },
  doctor: {
    name: "Doctor",
    side: "Town",
    color: "#78d4bd",
    power:
      "Protect one person from all attacks tonight, including yourself. Choose someone different each night.",
    goal: "Keep the town alive and vote out every Mafia member.",
  },
  villager: {
    name: "Villager",
    side: "Town",
    color: "#f0b064",
    power:
      "Listen for contradictions and cast a vote by day. At night, make a private guess so nobody can spot the special roles.",
    goal: "Find and vote out every Mafia member.",
  },
  vigilante: {
    name: "Vigilante",
    side: "Town",
    color: "#ccb0e7",
    power:
      "You have one shot for the entire game. Use it at night or save it. A Doctor can block it, and the shot is still spent.",
    goal: "Help the town eliminate every Mafia member.",
  },
  tracker: {
    name: "Tracker",
    side: "Town",
    color: "#bed888",
    power:
      "Watch one other person each night. At dawn, learn if they used a power. You won’t learn their role or target.",
    goal: "Activity can mean a Mafia pick, an investigation, a save or a shot. Eliminate all Mafia.",
  },
  host: {
    name: "Narrator",
    side: "Host",
    color: "#efc47a",
    power:
      "Run the room without playing a role. Your private host panel shows every card, who’s ready and who chose whom.",
    goal: "Choose Start morning story for a private preview. You have a minute to tell the story. Only Reveal to table makes the news public. Read the cues aloud. Keep the secrets to yourself.",
  },
};
export const titleCase = {
  reveal: "The deal",
  night: "Night",
  story: "Morning story",
  day: "Day",
  vote: "The vote",
  ended: "Case closed",
  lobby: "The lobby",
};
export function IconLogo() {
  return (
    <svg
      viewBox="0 0 48 40"
      fill="none"
      width="44"
      height="38"
      aria-hidden="true"
    >
      <path
        d="M1 23 11 18 15 4l9 3 10-3 4 14 9 5H1ZM9 27 23 29 18 34ZM39 27 25 29 30 34Z"
        fill="currentColor"
      />
      <path d="M11 18q14 3 27 0" stroke="#100e0d" strokeWidth="2" />
    </svg>
  );
}
export function MiniLogo() {
  return (
    <span className="mini">
      <IconLogo />
      <span>MAFIA</span>
    </span>
  );
}
export function Wordmark() {
  return (
    <div className="wordmark">
      <h1>MAFIA</h1>
      <div className="alibi">
        <i />
        <span>LAST ALIBI</span>
        <i />
      </div>
    </div>
  );
}
export function Chip({ children }) {
  return <span className="chip">{children}</span>;
}
export function Portrait({ role }) {
  return <img className="portrait" alt="" src={"/" + role + ".webp"} />;
}
export function RolePage({ role, children, guide = false }) {
  let r = roles[role];
  return (
    <div className="rolepage" style={{ "--role": r.color }}>
      <div className="art">
        <Portrait role={role} />
        <div>
          <span className="kicker">
            {r.side}{" "}
            {guide ? "· Role guide" : role === "host" ? "" : "· Private role"}
          </span>
          <h2>{r.name}</h2>
        </div>
      </div>
      <div className="rolecopy">
        <p>{r.power}</p>
        <p className="small">{r.goal}</p>
        {children}
      </div>
    </div>
  );
}
export function How({ hide, first }) {
  const [role, setRole] = useState(first || "mafia");
  const [book, read] = useState(!first);
  return (
    <div className="guide">
      <div className="tabs">
        <button aria-pressed={book} onClick={() => read(true)}>
          Rule book
        </button>
        <button aria-pressed={!book} onClick={() => read(false)}>
          Roles & powers
        </button>
      </div>
      {book ? (
        <div className="steps">
          <header className="introbook">
            <p className="kicker">5–14 players · 1 narrator</p>
            <h2>Trust no one.</h2>
            <p>
              Town has to find every Mafia member. Mafia win as soon as they
              equal or outnumber the rest. You can bluff about your card. You
              can’t show it as proof.
            </p>
          </header>
          {[
            [
              UsersRound,
              "1 · Gather the table",
              "One person taps Host a game and narrates. Everyone else scans the QR or opens the invite and enters a name. The role mix updates automatically.",
            ],
            [
              EyeOff,
              "2 · Deal in secret",
              "The host deals. Read your card privately and tap Hide card. Only Mafia know their teammates. The narrator can see every role and choice.",
            ],
            [
              Moon,
              "3 · Make a night choice",
              "Everyone still playing taps a name or passes. The Mafia’s top target is attacked unless tied. The Doctor can save someone. Villager hunches are decoys.",
            ],
            [
              Sun,
              "4 · Put the phones down",
              "Put your phones down for the narrator’s story. The host reveals the news when the story ends. Who changed their story? Anyone eliminated watches in silence.",
            ],
            [
              Vote,
              "5 · Vote, then repeat",
              "Vote privately or pass. You can’t vote for yourself. The player with the most votes is out. Tied leaders get one runoff. Another tie or all passes means nobody leaves. Repeat from night until one side wins.",
            ],
          ].map(([Icon, title, copy]) => (
            <div key={title}>
              <Icon size={20} />
              <div>
                <b>{title}</b>
                <p>{copy}</p>
              </div>
            </div>
          ))}
          <details>
            <summary>
              Hosting your first game
              <ChevronDown />
            </summary>
            <p>
              Start with the default roles. You’ll have 1 Mafia for 5–6 players,
              2 for 7–10, or 3 for 11–14. Every table has a Cop and Doctor. Add
              the Vigilante at 7 or the Tracker at 9.
            </p>
            <p>
              Tap Start morning story to preview the news. Tell your story, then
              tap Reveal to table. The minute is a guide. Give everyone a chance
              to speak. The 90-second timer is optional. Closing a turn early
              counts missing choices as passes. Three rounds without an
              elimination end in a draw.
            </p>
          </details>
          <details>
            <summary>
              One phone for everyone
              <ChevronDown />
            </summary>
            <p>
              Start with Pass one phone. Add names, make a narrator PIN and
              leave the tab open. Pass only to the name shown. At dawn use Pass
              for morning updates so everyone sees their card without giving
              away who has new clues.
            </p>
          </details>
          <details>
            <summary>
              Lost a connection?
              <ChevronDown />
            </summary>
            <p>
              Reopen the invite in the same browser. Check your last choice.
              Switching phones? The host can open Room menu and give you a
              private QR. Scan within two minutes to move your seat.
            </p>
            <p>
              Use a nickname. Live rooms expire after 16 hours without an
              action. The host can close a room immediately.
            </p>
          </details>
          <a
            href="/rulebook.pdf"
            target="_blank"
            rel="noopener"
            className="booklink"
          >
            <ScrollText />
            Full rule book & narrator script · PDF
          </a>
        </div>
      ) : (
        <>
          <div className="rolebar">
            {Object.keys(roles).map((id) => (
              <button
                key={id}
                aria-pressed={id === role}
                onClick={() => setRole(id)}
              >
                <Portrait role={id} />
                <span>{roles[id].name}</span>
              </button>
            ))}
          </div>
          <RolePage role={role} guide />
        </>
      )}
      <button className="primary" onClick={hide}>
        Got it
      </button>
    </div>
  );
}
export function Drawer({ title, children, hide, secret = false }) {
  const ref = useRef(null),
    close = useRef(hide);
  close.current = hide;
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onHide = () => close.current();
    if (secret) {
      window.addEventListener("blur", onHide);
      document.addEventListener("visibilitychange", onHide);
      window.addEventListener("pagehide", onHide);
    }
    return () => {
      window.removeEventListener("blur", onHide);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      document.body.style.overflow = previous;
      d.close();
    };
  }, [secret]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        hide();
      }}
      onClick={(e) => {
        if (e.target === ref.current) hide();
      }}
    >
      <div className="drawer">
        <div className="dhead">
          <h2>{title}</h2>
          <button aria-label="Close" className="circle" onClick={hide}>
            <X />
          </button>
        </div>
        <div className="dbody">{children}</div>
      </div>
    </dialog>
  );
}
export function QR({ url }) {
  let svg;
  try {
    svg = qrSVG(url);
  } catch {
    return <p>Use the link or code below.</p>;
  }
  return <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />;
}
export function Share({ code, zoom }) {
  const url = location.origin + "/?room=" + code;
  const [notice, msg] = useState("");
  async function send(native) {
    msg("");
    try {
      if (native && navigator.share)
        await navigator.share({
          title: "Mafia · Last Alibi",
          text: "Join my Mafia table · " + code,
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        msg("Invite link copied");
      }
    } catch (e) {
      if (e.name !== "AbortError") msg("manual");
    }
  }
  return (
    <div className="invite">
      <button
        className="qrwrap"
        aria-label="Enlarge QR code"
        onClick={() => zoom(url)}
      >
        <QR url={url} />
        <Maximize2 size={16} />
      </button>
      <div>
        <div className="kicker">Join code</div>
        <div className="code">{code}</div>
        <p className="small">Scan or open the link on each phone.</p>
      </div>
      <div className="actions">
        <button className="primary" onClick={() => send(true)}>
          <Share2 />
          Share invite
        </button>
        <button className="secondary" onClick={() => send(false)}>
          <Copy />
          Copy link
        </button>
      </div>
      {notice === "manual" ? (
        <input
          aria-label="Invitation link"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
        />
      ) : (
        notice && (
          <div className="good" role="status">
            {notice}
          </div>
        )
      )}
    </div>
  );
}
export function Deck({ game, info }) {
  return (
    <div>
      <div className="split">
        <h3>Role mix</h3>
        <span className="small">
          {game.players.length < 5
            ? "At 5 players"
            : game.players.length + " players"}
        </span>
      </div>
      <div className="deck">
        {Object.entries(game.counts).map(([k, n]) =>
          n > 0 ? (
            <button key={k} onClick={() => info(k)}>
              <Portrait role={k} />
              <b>{n}</b>
              <span>
                {roles[k].name}
                {k === "villager" && n > 1 ? "s" : ""}
              </span>
            </button>
          ) : null,
        )}
      </div>
    </div>
  );
}
export function Timer() {
  const [left, setTime] = useState(90),
    [end, setEnd] = useState(0);
  useEffect(() => {
    if (!end) return;
    const tick = () => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setTime(n);
      if (!n) setEnd(0);
    };
    tick();
    const h = setInterval(tick, 300);
    return () => clearInterval(h);
  }, [end]);
  return (
    <div className="timer">
      <Clock3 />
      <strong>
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </strong>
      <button
        className="text"
        onClick={() => {
          if (end) setEnd(0);
          else setEnd(Date.now() + (left || 90) * 1000);
        }}
      >
        {end ? <Pause /> : <Play />}
        {end
          ? "Pause"
          : left === 90
            ? "Start timer"
            : left
              ? "Resume"
              : "Restart"}
      </button>
      <button
        className="circle"
        aria-label="Reset timer"
        onClick={() => {
          setTime(90);
          setEnd(0);
        }}
      >
        <RotateCcw />
      </button>
    </div>
  );
}
export function Log({ game }) {
  if (!game.log.length) return null;
  return (
    <details>
      <summary>
        <ScrollText /> Table history
        <ChevronDown />
      </summary>
      <ol className="history">
        {game.log
          .slice()
          .reverse()
          .map((s, i) => (
            <li key={i}>{s}</li>
          ))}
      </ol>
    </details>
  );
}
export function Handoff({ url, name }) {
  const [seconds, tick] = useState(120);
  useEffect(() => {
    const end = Date.now() + 120000;
    let t = setInterval(
      () => tick(Math.max(0, Math.ceil((end - Date.now()) / 1000))),
      500,
    );
    return () => clearInterval(t);
  }, []);
  return (
    <div className="stack centered">
      <p>
        Only <b>{name}</b> should scan this. Their previous device will lose
        access once they accept.
      </p>
      {seconds > 0 ? (
        <>
          <QR url={url} />
          <Chip>Valid for {seconds}s · Single use</Chip>
        </>
      ) : (
        <p>Code expired. Close this panel to issue another.</p>
      )}
    </div>
  );
}
export function Sound() {
  const [active, toggle] = useState(false);
  const ctx = useRef(null);
  useEffect(
    () => () => {
      ctx.current?.close();
    },
    [],
  );
  function music() {
    if (active) {
      ctx.current?.close();
      ctx.current = null;
      toggle(false);
      return;
    }
    try {
      const c = new AudioContext();
      ctx.current = c;
      const master = c.createGain();
      master.gain.value = 0.14;
      master.connect(c.destination);
      // Original short muted jazz loop. No sound changes in response to a secret role.
      const notes = [
        146.83, 220, 261.63, 329.63, 246.94, 185, 220, 164.81, 130.81, 196,
        233.08, 293.66, 220, 164.81, 196, 146.83,
      ];
      function bar() {
        if (ctx.current !== c) return;
        notes.forEach((hz, i) => {
          const t = c.currentTime + i * 0.58 + (i % 2 ? 0.08 : 0);
          for (const layer of i % 4 === 0 ? [0.5, 1, 1.5] : [1]) {
            const o = c.createOscillator(),
              g = c.createGain();
            o.type = layer === 0.5 ? "triangle" : "sine";
            o.frequency.value = hz * layer;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(layer === 1 ? 0.22 : 0.12, t + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
            o.connect(g).connect(master);
            o.start(t);
            o.stop(t + 1.75);
          }
        });
        setTimeout(bar, notes.length * 580);
      }
      c.resume();
      bar();
      toggle(true);
    } catch {}
  }
  return (
    <button
      className="circle music"
      aria-label={active ? "Mute music" : "Play music"}
      aria-pressed={active}
      onClick={music}
    >
      {active ? <Volume2 /> : <VolumeX />}
    </button>
  );
}
