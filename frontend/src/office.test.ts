import { afterEach, expect, test, vi } from "vitest";
import { enterOffice } from "./office";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("waits through a minute of cold start and creates only one seat", async () => {
  vi.useFakeTimers();
  let posts = 0;
  const start = Date.now();
  vi.stubGlobal("fetch", async (path: string) => {
    if (path === "/health") {
      const elapsed = Date.now() - start;
      if (elapsed < 10000) throw new TypeError("network");
      if (elapsed < 30000) return new Response("starting", { status: 503 });
      if (elapsed < 60000) return new Response("<html>Waking</html>");
      return Response.json({ ok: true });
    }
    posts++;
    return Response.json({ code: "BX7K2P" });
  });
  const pending = enterOffice("/api/demo", "{}", new AbortController().signal);
  await vi.advanceTimersByTimeAsync(55000);
  expect(posts).toBe(0);
  await vi.advanceTimersByTimeAsync(6000);
  expect(await pending).toBe("BX7K2P");
  expect(posts).toBe(1);
});

test("keeps the join rejection and never retries the POST", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(
      Response.json({ detail: "Name taken" }, { status: 409 }),
    );
  vi.stubGlobal("fetch", fetcher);
  await expect(
    enterOffice("/api/rooms/BX7K2P/join", "{}", new AbortController().signal),
  ).rejects.toThrow("Name taken");
  expect(fetcher).toHaveBeenCalledTimes(2);
});
