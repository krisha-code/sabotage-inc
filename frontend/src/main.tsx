import { useState, useEffect, useRef, type FormEvent } from "react";
import { enterOffice } from "./office";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useParams,
  useNavigate,
} from "react-router-dom";
import { useRoom } from "./net/useRoom";
import "./styles/tokens.css";
import css from "./App.module.css";
const jam =
  "At tables of 4 or 5, a paper jam has a 15% chance each shift to add one mistake. Jams are revealed at the end.";
import { Invite } from "./Social";
import Game from "./Game";
function Home() {
  return (
    <article>
      <div className={css.brand}>
        <i className={css.logo} />
        Deadline Industries
      </div>
      <div className={css.docket + " row"}>
        <h1 className={css.title}>Sabotage Inc.</h1>
        <svg
          aria-hidden="true"
          viewBox="0 0 90 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        >
          <path fill="var(--dispatch-copy)" d="M11 33h63v61H11z" />
          <path fill="var(--print-copy)" d="M5 27h63v61H5z" />
          <path fill="var(--sheet)" d="M1 21h63v61H1z" />
          <path d="M10 31h24m-24 9h14m-14 9h40m-40 9h30" />
          <g transform="rotate(-24 58 42)">
            <path fill="var(--desk)" d="M46 34C49 26 35 3 57 3S65 26 68 34Z" />
            <path fill="var(--sheet)" d="M33 35h48l5 12H28z" />
            <path fill="var(--stamp-red)" d="M29 47h56v7H29z" />
          </g>
          <path
            stroke="var(--stamp-red)"
            strokeWidth="5"
            d="m21 64 19 10m-17 2 15-15"
          />
        </svg>
      </div>
      <p>
        Three shipments. One undercover colleague trying to delay the launch.
      </p>
      <div className={css.strip}>
        <span className="Print">Print</span> +{" "}
        <span className="Dispatch">Dispatch</span>
      </div>
      <Link to="/create">Create a room</Link>
      <Link className="light" to="/join">
        Join with code
      </Link>
      <Link className="light" to="/solo">
        Try it alone
      </Link>
      <Link className="light" to="/how-to-play">
        How to play
      </Link>
      <section>4 to 8 per table, about 4 minutes</section>
    </article>
  );
}
function Entry({ kind }: { kind: string }) {
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [kind]);
  const nav = useNavigate(),
    [error, err] = useState(""),
    [busy, set] = useState(false),
    [code, change] = useState(useParams().code?.toUpperCase() || "");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    set(true);
    err("");
    try {
      const roomCode = await enterOffice(
        kind === "solo"
          ? "/api/demo"
          : "/api/rooms" +
              (kind === "join" ? "/" + encodeURIComponent(code) + "/join" : ""),
        JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
        controller.signal,
      );
      if (!controller.signal.aborted) nav("/room/" + roomCode);
    } catch (cause) {
      if (!controller.signal.aborted)
        err(
          cause instanceof Error && cause.constructor === Error
            ? cause.message
            : "Connection interrupted. Check your connection and try again.",
        );
    } finally {
      request.current = null;
      set(false);
    }
  }
  return (
    <article>
      <h1>
        {kind === "join"
          ? "Join with code"
          : kind === "solo"
            ? "Try it alone"
            : "Create a room"}
      </h1>
      <form onSubmit={submit}>
        {kind === "join" ? (
          <label>
            Room code
            <input
              required
              pattern="[A-Z2-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => change(e.target.value.trim().toUpperCase())}
            />
          </label>
        ) : kind === "solo" ? (
          <label>
            Assignment
            <select name="role">
              <option value="random">Random role</option>
              <option value="crew">Be crew</option>
              <option value="saboteur">Be the saboteur</option>
            </select>
          </label>
        ) : (
          <label>
            Game
            <select name="mode">
              <option value="casual">Casual · one table</option>
              <option value="cup">Office Cup · 3 matches, up to 60</option>
            </select>
          </label>
        )}
        <label>
          Nickname
          <input
            required
            defaultValue={kind === "solo" ? "Alex" : ""}
            name="name"
            autoComplete="nickname"
            maxLength={16}
          />
        </label>
        <p role="alert">{error}</p>
        {busy && (
          <p role="status">
            Connecting to the office. After a break this can take about a
            minute. Keep this page open.
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? "Waking the office…"
            : kind === "join"
              ? "Join room"
              : kind === "solo"
                ? "Start solo"
                : "Create room"}
        </button>
      </form>
      <Link className="light" to="/">
        Back to home
      </Link>
    </article>
  );
}
function Room() {
  const { s, status, send, retry, error, offset } = useRoom(useParams().code!);
  const [copy, setCopy] = useState("Copy invite link");
  if (status || !s)
    return (
      <article role="alert">
        {status}
        <button className="primary" onClick={retry}>
          Retry
        </button>
        <Link to="/">Back to home</Link>
      </article>
    );
  if (s.room.phase !== "LOBBY") return <Game {...{ s, send, error, offset }} />;
  const count = s.table.players.filter((p) => p.online).length;
  const link = location.origin + "/join/" + s.room.code;
  return (
    <>
      <header>
        Deadline Industries <b>{s.you.name}</b>
      </header>
      {error && <article role="alert">{error}</article>}
      <article>
        <h1>Room code</h1>
        <code className={css.code}>{s.room.code}</code>
        <button
          className="primary"
          onClick={() =>
            !navigator.clipboard
              ? setCopy(link)
              : navigator.clipboard
                  .writeText(link)
                  .then(() => setCopy("Copied"))
                  .catch(() => setCopy(link))
          }
        >
          {copy}
        </button>
        <Invite url={link} />
        <h2>Roster · {s.room.playerCount}</h2>
        {s.table.players.map((p) => (
          <div className="line row" key={p.id}>
            {p.name} {p.online ? "· here" : "· offline"}
            {s.you.isHost && p.id !== s.you.id && (
              <button onClick={() => send("KICK", { targetId: p.id })}>
                Remove
              </button>
            )}
          </div>
        ))}
        <p>{jam}</p>
        {s.you.isHost && (
          <>
            <button
              className="primary"
              disabled={count < 4 || count !== s.room.playerCount}
              onClick={() => send("START")}
            >
              Start
            </button>
            {count < 4
              ? "Waiting for " +
                (4 - count) +
                " more " +
                (count === 3 ? "person." : "people.")
              : count !== s.room.playerCount
                ? "Waiting for offline players."
                : ""}
          </>
        )}
        <button className="wide" onClick={() => send("LEAVE")}>
          Leave room
        </button>
      </article>
    </>
  );
}
function Help() {
  return (
    <article>
      <h1>How to play</h1>
      <p>
        Check your order and stamp it. Choose which desk gets the one backup
        reviewer. One person here is trying to delay the launch. Compare who was
        on the desks that made mistakes. After three shifts, vote privately for
        the saboteur.
      </p>
      <p>
        Approve only signed orders within the limit that follow today’s memo.
        Hold a stamp, choose backup, then file. Backup fixes one mistake at its
        desk. Ties go by lot. Two deliveries win for crew. A tied ballot accuses
        nobody.
      </p>
      <p>{jam}</p>
      <Link to="/">Back to home</Link>
    </article>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: "absolute" }}
    >
      <filter id="ink">
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".65"
          numOctaves="3"
          result="rough"
        />
        <feDisplacementMap in="SourceGraphic" in2="rough" scale="3" />
      </filter>
    </svg>
    <main>
      <Routes>
        <Route path="/solo" element={<Entry kind="solo" />} />
        <Route path="/create" element={<Entry kind="create" />} />
        <Route path="/join/:code?" element={<Entry kind="join" />} />
        <Route path="/room/:code" element={<Room />} />
        <Route path="/how-to-play" element={<Help />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </main>
  </BrowserRouter>,
);
