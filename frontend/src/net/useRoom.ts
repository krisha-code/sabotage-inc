import { useEffect, useState, useRef } from "react";
import { newer } from "../time";
import type { Send, Snapshot } from "./protocol";
export function useRoom(code: string) {
  const [s, set] = useState<Snapshot>(),
    [error, err] = useState(""),
    [status, state] = useState("Waking the office…"),
    [retry, bump] = useState(0);
  const ref = useRef<WebSocket | null>(null),
    offset = useRef(0);
  useEffect(() => {
    let done = false,
      timeout = 0;
    function open() {
      const w = (ref.current = new WebSocket(
        location.origin.replace(/^http/, "ws") + "/ws/" + code,
      ));
      w.onmessage = (e) => {
        if (done || ref.current !== w) return;
        const d = JSON.parse(e.data);
        if (d.type === "SNAPSHOT") {
          state("");
          err("");
          set((old) => {
            if (!newer(d.revision, old?.revision)) return old;
            offset.current = d.serverNow - Date.now();
            return d;
          });
        }
        if (d.type === "ERROR") err(d.message);
      };
      w.onclose = (e) => {
        if (done || ref.current !== w) return;
        state(
          e.code === 4404
            ? "This room has ended. The server restarted."
            : e.code === 4409
              ? "Your seat opened in another tab."
              : e.code === 4403
                ? "Your seat is no longer available."
                : "Reconnecting…",
        );
        if (e.code < 4400) timeout = window.setTimeout(open, 2000);
      };
    }
    open();
    const ping = setInterval(() => {
      if (ref.current?.readyState === 1)
        ref.current.send(
          JSON.stringify({ type: "PING", requestId: crypto.randomUUID() }),
        );
    }, 10000);
    return () => {
      done = true;
      clearInterval(ping);
      clearTimeout(timeout);
      ref.current?.close();
    };
  }, [code, retry]);
  const send: Send = (type, data = {}) => {
    err("");
    if (ref.current?.readyState === 1)
      ref.current.send(
        JSON.stringify({ ...data, type, requestId: crypto.randomUUID() }),
      );
  };
  return { s, send, status, error, offset, retry: () => bump((x) => x + 1) };
}
