/**
 * In-process scheduler for local dev and single-server hosting: processes due drip emails and task reminders every minute.
 * On serverless hosts, set ENABLE_SCHEDULER=0 and call POST /api/cron/tick from a cron instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.ENABLE_SCHEDULER === "0" || process.env.NEXT_PHASE === "phase-production-build") return;
  const g = globalThis as unknown as { __tick?: ReturnType<typeof setInterval> };
  if (g.__tick) return;
  const { processDue } = await import("@/lib/engine");
  let running = false;
  g.__tick = setInterval(async () => {
    if (running) return; // never overlap ticks
    running = true;
    try { await processDue(); } catch (e) { console.error("[scheduler] tick failed", e); } finally { running = false; }
  }, 60_000);
  g.__tick.unref?.();
}
