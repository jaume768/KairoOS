export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.DATABASE_URL) {
    const { sync } = await import("./lib/shop");
    const run = () =>
      sync(undefined, true).catch(() =>
        console.warn("Sincronización aplazada"),
      );
    void run();
    setInterval(run, 60000).unref();
  }
}
