import { useState, useRef, useEffect, type MutableRefObject } from "react";
import type { Snapshot, Send, Order, Report } from "./net/protocol";
import { Link } from "react-router-dom";
import { Notes, thunk } from "./Social";
import { seconds } from "./time";
import styles from "./Game.module.css";
type Props = { s: Snapshot; send: Send };
const desks = ["Print", "Dispatch"];
const title: Record<string, string> = {
  BRIEFING: "Briefing",
  DESK_TALK: "Desk talk",
  REVIEW: "Work order",
  REPORT: "Shift report",
  INVESTIGATION: "Investigation",
  VOTE: "Secret ballot",
  REVEAL: "Case closed",
  VOID: "Match voided",
  SEATING: "Next match",
  FINAL: "Cup results",
};
function Role({ role, big = false }: { role: string; big?: boolean }) {
  const [open, set] = useState(false);
  useEffect(() => {
    const hide = () => set(false);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", hide);
    };
  }, []);
  return (
    <div className={big ? styles.mail : styles.peek}>
      <button
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          set(true);
        }}
        onPointerUp={() => set(false)}
        onPointerCancel={() => set(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") set(true);
        }}
        onKeyUp={() => set(false)}
        onBlur={() => set(false)}
      >
        {open ? role : big ? "Hold to open" : "Hold ID"}
      </button>
      {big && (
        <>
          <p>
            {open
              ? role === "crew"
                ? "Deliver at least two shipments."
                : "Delay at least two shipments. Stay unidentified."
              : "Your private assignment"}
          </p>
          <button aria-pressed={open} onClick={() => set(!open)}>
            {open ? "Seal envelope" : "Tap to open"}
          </button>
        </>
      )}
    </div>
  );
}
function Fields({ o }: { o: Order }) {
  return (
    <>
      {Object.entries({
        Reference: o.reference,
        Quantity: o.quantity,
        Limit: o.limit,
        Signed: o.signed ? "Yes" : "No",
        Day: o.day,
        Batch: o.batch,
      }).map(([k, v]) => (
        <div key={k} className="row line">
          {k}
          <code>{v}</code>
        </div>
      ))}
    </>
  );
}
function Stamp({
  word,
  selected,
  choose,
  tap,
}: {
  word: string;
  selected: boolean;
  choose: () => void;
  tap: boolean;
}) {
  const timer = useRef(0);
  function cancel() {
    clearTimeout(timer.current);
  }
  useEffect(() => cancel, []);
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={"mark " + (word === "approve" ? "good" : "bad")}
      onPointerDown={(e) => {
        if (!tap && e.button === 0)
          timer.current = window.setTimeout(choose, 350);
      }}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onPointerUp={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (tap || !e.detail) choose();
      }}
    >
      {word}
    </button>
  );
}
function Review({ s, send }: Props) {
  const { room, you, table } = s,
    sub = you.submission;
  const [stamp, mark] = useState(sub?.stamp || ""),
    [backup, choose] = useState(sub?.backup || ""),
    [tap, toggle] = useState(localStorage.tap === "1"),
    [angle, turn] = useState(-4);
  const desk = desks.find((d) => table.desks[d].includes(you.id))!;
  const saved = sub?.stamp === stamp && sub.backup === backup;
  return (
    <>
      <div className={desk}>
        <b>
          {desk} desk · {desk === "Print" ? "PR" : "DS"}
        </b>
        <br />
        Approve only if signed and quantity ≤ limit.
        {table.memo && (
          <div>
            <b>Memo · {table.memo}</b>
          </div>
        )}
      </div>
      <div className={styles.order}>
        <Fields o={you.order!} />
        {stamp && (
          <div key={angle} className={styles.land}>
            <b
              style={{ transform: "rotate(" + angle + "deg)" }}
              className={"mark " + (stamp === "approve" ? "good" : "bad")}
            >
              {stamp}
            </b>
          </div>
        )}
      </div>
      <div className={styles.rack}>
        <div className="row">
          <label>
            <input
              type="checkbox"
              checked={tap}
              onChange={(e) => {
                toggle(e.target.checked);
                localStorage.tap = e.target.checked ? "1" : "0";
              }}
            />{" "}
            Single tap
          </label>
          <span>
            {table.filedCount} of {table.players.length} filed
          </span>
        </div>
        <div className="pair">
          {["approve", "return"].map((word) => (
            <Stamp
              key={word}
              {...{ word, tap }}
              selected={stamp === word}
              choose={() => {
                mark(word);
                turn(Math.random() * 12 - 6);
                thunk();
                navigator.vibrate?.(22);
                if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
                  document
                    .querySelector("article")
                    ?.animate(
                      [{ transform: "translateY(2px)" }, { transform: "none" }],
                      125,
                    );
              }}
            />
          ))}
        </div>
        <details>
          <summary>Stamp settings</summary>
          <label>
            <input
              type="checkbox"
              defaultChecked={localStorage.sound === "1"}
              onChange={(e) => {
                localStorage.sound = e.target.checked ? "1" : "0";
                thunk();
              }}
            />{" "}
            Sound
          </label>
        </details>
        {tap ? "Tap" : "Hold"} a stamp · Backup to
        <div className="pair">
          {desks.map((d) => (
            <button
              key={d}
              className={d}
              aria-pressed={backup === d}
              onClick={() => choose(d)}
            >
              {d}
            </button>
          ))}
        </div>
        <button
          className="primary"
          disabled={!stamp || !backup || saved}
          onClick={() =>
            send("SUBMIT_REVIEW", {
              match: room.match,
              shift: room.shift,
              stamp,
              backup,
            })
          }
        >
          {saved
            ? "Filed. You can change it until time runs out."
            : "File my order"}
        </button>
      </div>
    </>
  );
}
function Slip({
  r,
  n,
  name,
}: {
  r: Report;
  n: number;
  name: (id: string) => string;
}) {
  return (
    <section className={"typed " + styles.slip}>
      <h3>Shift {n} report</h3>
      {desks.map((d) => (
        <p key={d}>
          <b>{d}</b> · {r.desks[d].map(name).join(", ")}
          <br />
          {d} had {r.mistakes[d]} mistake{r.mistakes[d] !== 1 ? "s" : ""}.
        </p>
      ))}
      <p>
        {r.backup} had backup.{r.byLot ? " Drawn by lot." : ""}{" "}
        {r.fixed ? "Fixed one mistake." : "Nothing to fix."}
      </p>
      <p>Missed · {r.missed}</p>
      <b
        aria-label={r.delivered ? "Shipment delivered." : "Shipment delayed."}
        className={"mark " + (r.delivered ? "good" : "bad")}
      >
        {r.delivered ? "Delivered" : "Delayed"}
      </b>
    </section>
  );
}
function Replay({ v }: { v: NonNullable<Snapshot["reveal"]> }) {
  const [n, step] = useState(0),
    [open, peel] = useState(false);
  const x = v.replay[n];
  return (
    <section>
      <h2>Carbon replay</h2>
      <div className="pair">
        {v.replay.map((_, i) => (
          <button
            key={i}
            aria-pressed={n === i}
            onClick={() => {
              step(i);
              peel(false);
            }}
          >
            Shift {i + 1}
          </button>
        ))}
      </div>
      <button className="primary" onClick={() => peel(!open)}>
        {open ? "Cover order" : "Peel back carbon copy"}
      </button>
      {open && (
        <div className={styles.peel}>
          <p>
            {x.desk} · {x.memo || "No memo"}
          </p>
          <Fields o={x.order} />
          <b className={"mark " + (x.stamp === "approve" ? "good" : "bad")}>
            {x.stamp || "Missing"}
          </b>
          <p>Correct stamp · {x.correct}</p>
          <p>
            Ordinary mistakes · {x.ordinary}
            <br />
            Paper jam · {x.jam || "None"}
          </p>
        </div>
      )}
    </section>
  );
}
function Body({ s, send }: Props) {
  const { room: r, you: y, table: t, reveal: v } = s;
  const [choice, select] = useState(y.vote || "");
  const name = (i: string) => {
    const p = t.players.find((p) => p.id === i);
    return p ? p.name + (p.bot ? " (Bot)" : "") : "—";
  };
  const reports = t.reports.map((x, i) => (
    <Slip key={i} r={x} n={i + 1} name={name} />
  ));
  const ready = r.mode !== "cup" && (
    <button
      className="primary"
      disabled={y.ready}
      onClick={() => send("SET_READY")}
    >
      {y.ready ? "Ready · waiting for colleagues" : "Ready"}
    </button>
  );
  if (s.standings)
    return (
      <>
        {r.phase === "SEATING" ? (
          <>
            <h1>Table {y.tableNo}</h1>
            <h2>{desks.find((d) => t.desks[d].includes(y.id))} desk</h2>
          </>
        ) : (
          <>
            <h2>
              Champion ·{" "}
              {s.standings
                .filter((p) => p.rank === 1)
                .map((p) => p.name)
                .join(", ")}
            </h2>
            {Object.entries(s.awards || {}).map(([k, v]) => (
              <p key={k}>
                <b>{k}</b> · {v.join(", ") || "No award"}
              </p>
            ))}
          </>
        )}
        <h2>Standings</h2>
        {s.standings.map((p) => (
          <div className="row line" key={p.name}>
            <b>
              {p.rank}. {p.name}
              {p.withdrawn ? " · left" : ""}
            </b>
            <code>
              {p.total} · {p.bonuses} bonuses
            </code>
          </div>
        ))}
        {r.phase === "FINAL" && <Link to="/">Back to home</Link>}
      </>
    );
  switch (r.phase) {
    case "BRIEFING":
      return <Role role={y.role} big />;
    case "DESK_TALK":
    case "INVESTIGATION":
      return (
        <>
          <p>
            {r.phase === "INVESTIGATION"
              ? "Compare the three reports before voting."
              : t.memo || "No memo today."}
          </p>
          {desks.map((d) => (
            <div key={d} className={d}>
              <b>
                {d}
                {t.desks[d].includes(y.id) ? " · your desk" : ""}
              </b>
              <p>{t.desks[d].map(name).join(", ")}</p>
            </div>
          ))}
          {ready}
          <Notes s={s} send={send} />
          {reports.length > 0 ? (
            <div className={styles.reports}>{reports}</div>
          ) : (
            <p>No reports yet.</p>
          )}
        </>
      );
    case "REVIEW":
      return <Review {...{ s, send }} />;
    case "REPORT":
      return (
        <>
          {y.missed && (
            <p className="bad">
              Time’s up. Nothing was filed, so this counts as one mistake.
            </p>
          )}
          {reports.at(-1)}
          {reports.length > 1 && (
            <details>
              <summary>Earlier reports</summary>
              {reports.slice(0, -1)}
            </details>
          )}
        </>
      );
    case "VOTE":
      return (
        <>
          {t.players
            .filter((p) => p.id !== y.id)
            .map((p) => (
              <button
                key={p.id}
                className="wide"
                aria-pressed={choice === p.id}
                onClick={() => select(p.id)}
              >
                {name(p.id)}
              </button>
            ))}
          <button
            className="primary"
            disabled={!choice || choice === y.vote}
            onClick={() =>
              send("VOTE_SUSPECT", { match: r.match, targetId: choice })
            }
          >
            {choice && choice === y.vote ? "Vote saved" : "Confirm vote"}
          </button>
          <p>Change until time runs out.</p>
          <details>
            <summary>Review reports</summary>
            {reports}
          </details>
        </>
      );
    case "REVEAL":
      if (v)
        return (
          <>
            <h2>
              {name(v.saboteur)} <span className="mark bad">Saboteur</span>
            </h2>
            <p>
              Mission · {v.mission} wins · {v.delivered} delivered
            </p>
            <p>
              Investigation ·{" "}
              {v.accused ? name(v.accused) + " accused" : "Nobody accused"}
            </p>
            {Object.entries(v.tally).map(([i, n]) => (
              <div className="line row" key={i}>
                {name(i)}
                <code>{n}</code>
              </div>
            ))}
            <h2>Your points · {v.points.total}</h2>
            <p>
              Shipments +{v.points.base}
              <br />
              Investigation +{v.points.bonus}
              <br />
              Running total · {v.total}
            </p>
            <Replay v={v} />
            <details>
              <summary>All shift reports</summary>
              {reports}
            </details>
            {r.mode === "cup" ? (
              <p>Standings follow automatically.</p>
            ) : (
              y.isHost && (
                <button
                  className="primary"
                  disabled={!!r.deadline}
                  onClick={() => send("PLAY_AGAIN")}
                >
                  Play again
                </button>
              )
            )}
            {r.mode !== "cup" && (
              <Link className="light" to="/">
                Back to home
              </Link>
            )}
          </>
        );
      return null;
    case "VOID":
      return (
        <>
          <p>{r.playerCount} still seated.</p>
          <p>
            A table had fewer than four recent players. No points awarded.
            Regroup to replay.
          </p>
          {y.isHost && r.mode === "cup" && r.playerCount < 4 ? (
            <button className="primary" onClick={() => send("FINISH_SERIES")}>
              Finish series
            </button>
          ) : (
            y.isHost && (
              <button className="primary" onClick={() => send("REPLAY_VOIDED")}>
                Replay match
              </button>
            )
          )}
        </>
      );
  }
}
export default function Game({
  s,
  send,
  error,
  offset,
}: Props & { error: string; offset: MutableRefObject<number> }) {
  const r = s.room,
    [time, tick] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 150);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [r.phase]);
  const left = seconds(r.deadline, time + offset.current);
  return (
    <>
      <header>
        <b>{r.phase==='FINAL'?'Office Cup':r.phase==='SEATING'?'Seating':'Shift '+r.shift+' of 3'}</b>
        {s.you.role && <Role key={r.phase} role={s.you.role} />}
        <span
          className={styles.clock}
          aria-live={left !== null && left <= 5 ? "polite" : "off"}
        >
          {left !== null && (
            <b className={left <= 5 ? styles.urgent : ""}>
              0:{String(left).padStart(2, "0")}
            </b>
          )}
        </span>
      </header>
      {r.deadline && (
        <div className={styles.track}>
          <div
            style={{
              width:
                Math.max(
                  0,
                  Math.min(
                    100,
                    ((r.deadline - time - offset.current) * 100) / r.duration,
                  ),
                ) + "%",
              background:
                left !== null && left <= 5
                  ? "var(--stamp-red)"
                  : "var(--print-copy)",
            }}
          />
        </div>
      )}
      <article>
        {r.mode === "cup" && (
          <p>
            Match {r.match} · Table {s.you.tableNo}
          </p>
        )}
        <h2 aria-live="polite">{title[r.phase]}</h2>
        {error && (
          <p role="alert" className="bad">
            {error}
          </p>
        )}
        <fieldset disabled={left === 0}>
          <Body key={[r.phase, r.match, r.shift].join()} {...{ s, send }} />
        </fieldset>
        {left === 0 && <p>Time’s up.</p>}
      </article>
      {r.mode === "solo" && (
        <article style={{ marginTop: "1rem" }}>
          {r.deadline && (
            <button className="primary" onClick={() => send("SKIP")}>
              Skip wait
            </button>
          )}
          <details>
            <summary>X-ray · last snapshot</summary>
            <pre>{JSON.stringify(s, null, 2)}</pre>
          </details>
        </article>
      )}
      <footer>
        {s.you.name} · {r.code}
        <button
          onClick={() => {
            if (confirm("Leave this game permanently?")) send("LEAVE");
          }}
        >
          Leave
        </button>
      </footer>
    </>
  );
}
