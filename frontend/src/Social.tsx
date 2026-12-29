import { useMemo, useState } from "react";
import QR from "./vendor/qr";
import type { Snapshot, Send } from "./net/protocol";
export function Invite({ url }: { url: string }) {
  const modules = useMemo(() => {
    const q = new QR(0, 1);
    q.addData(url);
    q.make();
    return q.modules;
  }, [url]);
  const size = modules.length + 8;
  return (
    <svg
      width="164"
      height="164"
      style={{ display: "block", margin: "auto", maxWidth: "100%" }}
      role="img"
      aria-label="Scan to join"
      viewBox={"0 0 " + size + " " + size}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="white" />
      <path
        d={modules
          .flatMap((row, y) =>
            row.map((cell, x) =>
              cell ? "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z" : "",
            ),
          )
          .join("")}
      />
    </svg>
  );
}
export function Notes({ s, send }: { s: Snapshot; send: Send }) {
  const key = ["notes", s.room.code, s.room.match, s.you.id].join("/");
  const [marks, set] = useState<Record<string, string>>(() =>
    JSON.parse(sessionStorage.getItem(key) || "{}"),
  );
  const { players, stickies } = s.table;
  const current = stickies.find((x) => x.source === s.you.id)?.target;
  const label = (id: string) => players.find((p) => p.id === id)?.name;
  return (
    <>
      <label>
        Public sticky note
        <select
          value={current || ""}
          onChange={(e) =>
            send("SET_STICKY", { targetId: e.target.value || null })
          }
        >
          <option value="">No note</option>
          {players
            .filter((p) => p.id !== s.you.id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.bot ? " (Bot)" : ""}
              </option>
            ))}
        </select>
      </label>
      {stickies.map((x) => (
        <span className="note" key={x.source}>
          {label(x.source)} → {label(x.target)}
        </span>
      ))}
      <details>
        <summary>My notebook · private</summary>
        {players
          .filter((p) => p.id !== s.you.id)
          .map((p) => (
            <label key={p.id}>
              {p.name}
              {p.bot ? " (Bot)" : ""}
              <select
                value={marks[p.id] || "Clear"}
                onChange={(e) => {
                  const next = { ...marks, [p.id]: e.target.value };
                  set(next);
                  sessionStorage.setItem(key, JSON.stringify(next));
                }}
              >
                {["Clear", "Unsure", "Suspect"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
      </details>
    </>
  );
}
let audio: AudioContext | undefined;
export function thunk() {
  if (localStorage.sound !== "1" || !window.AudioContext) return;
  const a = (audio ??= new AudioContext());
  void a.resume();
  const osc = a.createOscillator(),
    g = a.createGain(),
    t = a.currentTime;
  osc.frequency.setValueAtTime(165, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.09);
  g.gain.setValueAtTime(0.22, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(g).connect(a.destination);
  osc.start();
  osc.stop(t + 0.13);
}
