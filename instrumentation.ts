export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.DATABASE_URL) {
    const { sync } = await import("./lib/shop");
    const { refreshMeta } = await import("./lib/meta");
    const run = () => {
      sync(undefined, true).catch(() =>
        console.warn("Sincronización aplazada"),
      );
      refreshMeta().catch(() => console.warn("Consulta de Meta aplazada"));
    };
    run();
    setInterval(run, 60000).unref();
  }
}
