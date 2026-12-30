// A sleeping host can serve a temporary HTML page even with status 200.
// Retry only a read. Replaying a seat request could create a second room.
export async function enterOffice(
  path: string,
  body: string,
  signal: AbortSignal,
) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal.aborted) stop();
  signal.addEventListener("abort", stop);
  const timer = setTimeout(stop, 120000);
  try {
    while (!controller.signal.aborted) {
      let ready = false;
      try {
        const probe = await fetch("/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        ready = probe.ok && (await probe.json()).ok === true;
      } catch {
        // A gateway timeout or wake-up page is transient.
      }
      if (controller.signal.aborted) break;
      if (!ready) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        continue;
      }
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          typeof data.detail === "string" ? data.detail : "Please try again.",
        );
      if (typeof data.code !== "string" || !/^[A-Z2-9]{6}$/.test(data.code))
        break;
      return data.code as string;
    }
    throw new Error("The office is still waking up. Please try again.");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}
