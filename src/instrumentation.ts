/** Starts the daily reminder check with the server. It looks once every ten minutes and runs once a day. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.REMINDERS_AUTO !== "true") return;
  const { ranToday, runReminders } = await import("./lib/reminders");
  const { indiaHour } = await import("./lib/dates");
  const g = globalThis as { __ccmsTimer?: NodeJS.Timeout };
  const check = async () => {
    try {
      if (indiaHour() >= Number(process.env.REMINDERS_HOUR || 7) && !(await ranToday())) await runReminders();
    } catch (e) {
      console.error("Reminder run failed:", e);
    }
  };
  clearInterval(g.__ccmsTimer);
  g.__ccmsTimer = setInterval(check, 600_000);
  void check();
}
