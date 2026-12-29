// Set BASE_URL for a real server. Without it use the in-process adapter.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const origin = process.env.BASE_URL || "https://testserver";
const bridge = process.env.BASE_URL
  ? null
  : require("node:child_process").spawn(
      process.env.PYTHON || "python",
      ["-m", "e2e.bridge"],
      {
        env: { ...process.env, TIME_SCALE: process.env.TIME_SCALE || "0.16" },
        stdio: ["pipe", "pipe", "inherit"],
      },
    );
const sockets = {},
  pending = {};
const send = (k, op, obj = {}) =>
  bridge.stdin.write(JSON.stringify({ k, op, ...obj }) + "\n");
if (bridge)
  require("node:readline")
    .createInterface({ input: bridge.stdout })
    .on("line", (s) => {
      const d = JSON.parse(s);
      if (d.status) pending[d.k](d);
      else if (d.data) sockets[d.k]?.send(JSON.stringify(d.data));
      else if (d.close && d.close !== 4409)
        sockets[d.k]?.close({ code: d.close });
    });
const btn = (p, name) =>
  p.getByRole("button", { name, exact: typeof name === "string" });
const heading = (p, name) =>
  p
    .getByRole("heading", { name, exact: true })
    .first()
    .waitFor({ timeout: 30000 });
async function size(p, label) {
  const w = p.viewportSize().width;
  await p.screenshot({
    path: "screenshots/" + label + "-" + w + ".png",
    fullPage: true,
  });
  assert(
    await p.evaluate((wValue) => document.documentElement.scrollWidth <= wValue,w),
    "overflow " + label + " " + w,
  );
}
async function run(browser, mode, n) {
  const pages = await Promise.all(
    Array.from({ length: n }, async (_, i) => {
      const p = await browser.newPage({
        viewport: { width: i % 2 ? 390 : 320, height: 820 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: i % 2 ? "no-preference" : "reduce",
      });
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => console.error("page error", e.message));
      const k = mode + i;
      if (bridge) {
        await p.route("**/*", async (r) => {
          const path = new URL(r.request().url()).pathname;
          if (path.startsWith("/api/")) {
            const d = await new Promise((resolve) => {
              pending[k] = resolve;
              send(k, "post", { path, body: r.request().postDataJSON() });
            });
            await r.fulfill({ status: d.status, json: d.body });
          } else if (path.startsWith("/fonts/")) await r.abort();
          else
            await r.fulfill({
              path:
                "frontend/dist" +
                (path.startsWith("/assets/") ? path : "/index.html"),
            });
        });
        await p.routeWebSocket("**/ws/*", (ws) => {
          sockets[k] = ws;
          send(k, "open", { path: new URL(ws.url()).pathname });
          ws.onMessage((data) => send(k, "send", { data: JSON.parse(data) }));
          ws.onClose(() => {
            if (sockets[k] === ws) {
              delete sockets[k];
              send(k, "close");
            }
          });
        });
      }
      return p;
    }),
  );
  const [a, b] = pages;
  await a.goto(origin);
  await size(a, "home");
  if (mode === "solo") {
    await a.addStyleTag({ content: "html{font-size:200%!important}" });
    await size(a, "large-text");
    await a.reload();
  }
  if (mode === "solo") {
    await a.getByText("Try it alone").click();
    await btn(a, "Start solo").click();
    for (const phase of [
      "Briefing",
      "Desk talk",
      "Work order",
      "Shift report",
      "Desk talk",
      "Work order",
      "Shift report",
      "Desk talk",
      "Work order",
      "Shift report",
      "Investigation",
      "Secret ballot",
    ]) {
      await heading(a, phase);
      if (phase === "Work order") await file(a);
      if (phase === "Secret ballot") {
        await btn(a, "Ari (Bot)").click();
        await btn(a, "Confirm vote").click();
      }
      await btn(a, "Skip wait").click();
    }
    await heading(a, "Case closed");
    await btn(a, "Peel back carbon copy").click();
    await size(a, "solo-replay");
  } else {
    await a.getByText("Create a room").click();
    await a.locator("select").selectOption(mode);
    await a.getByLabel("Nickname").fill("Seat0");
    await btn(a, "Create room").click();
    await heading(a, "Room code");
    const code = await a.locator("code").innerText();
    await Promise.all(
      pages.slice(1).map(async (p, i) => {
        await p.goto(origin + "/join/" + code);
        await p.getByLabel("Nickname").fill("Seat" + (i + 1));
        await btn(p, "Join room").click();
        await heading(p, "Room code");
      }),
    );
    await size(b, "lobby");
    await btn(a, "Start").click();
    for (let match = 1; match <= (mode === "cup" ? 3 : 1); match++) {
      await heading(a, "Briefing");
      for (let shift = 1; shift <= 3; shift++) {
        await Promise.all(
          pages.map(async (p, i) => {
            await heading(p, "Desk talk");
            if (mode === "casual") await btn(p, "Ready").click();
            await heading(p, "Work order");
            if (shift === 1 && match === 1 && i < 2) await size(p, "review");
            if (i === 0 && mode === "casual" && shift === 1) {
              const ref = await p.locator("code").first().textContent();
              await p.reload();
              await heading(p, "Work order");
              assert.equal(await p.locator("code").first().textContent(), ref);
            }
            await file(p);
            await heading(p, "Shift report");
          }),
        );
        console.log(mode, match, shift, "filed", n);
      }
      await Promise.all(
        pages.map(async (p, i) => {
          await heading(p, "Investigation");
          if (mode === "casual") await btn(p, "Ready").click();
          await heading(p, "Secret ballot");
          await p.locator("fieldset button").first().click();
          await btn(p, "Confirm vote").click();
          await heading(p, "Case closed");
          if (i < 2) await size(p, "reveal");
        }),
      );
      if (mode === "cup" && match < 3) await heading(a, "Next match");
    }
    if (mode === "cup") {
      await Promise.all(pages.map((p) => heading(p, "Cup results")));
      const rows = await a.locator("fieldset .line").allTextContents();
      assert.equal(rows.length, n);
      for (const p of pages)
        assert.deepEqual(
          await p.locator("fieldset .line").allTextContents(),
          rows,
        );
      await size(a, "standings");
    }
  }
  console.log("PASS", mode, n);
  await Promise.all(pages.map((p) => p.context().close()));
}
async function file(p) {
  await p.getByLabel("Single tap").check();
  await btn(p, /^approve$/i).click();
  await btn(p, "Print").click();
  await btn(p, "File my order").click();
  await p.getByText("Filed. You can change it until time runs out.").waitFor();
}
(async () => {
  fs.mkdirSync("screenshots", { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    for (const [mode, n] of [
      ["casual", 4],
      ["cup", 8],
      ["solo", 1],
    ])
      if (!process.argv[2] || process.argv[2] === mode)
        await run(browser, mode, n);
  } finally {
    await browser.close();
    bridge?.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
