import { catalog, photos, sales } from "./queries";
import { db, get, put, open, seal, log } from "./db";
import type { Snapshot } from "./model";
const host = "pmr62y-88.myshopify.com";
async function request(
  path: string,
  body: string,
  headers: Record<string, string>,
) {
  const r = await fetch("https://" + host + path, {
    method: "POST",
    headers,
    body,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error("Shopify " + r.status);
  const data = await r.json();
  if (data.errors?.length) throw Error("Shopify GraphQL");
  return data;
}
async function login(id: string, secret: string): Promise<string> {
  const { access_token } = await request(
    "/admin/oauth/access_token",
    new URLSearchParams({
      client_id: id,
      client_secret: secret,
      grant_type: "client_credentials",
    }).toString(),
    { "Content-Type": "application/x-www-form-urlencoded" },
  );
  if (!access_token) throw Error("Token");
  return access_token;
}
// Hasta cuatro fotos del producto, la principal primero.
export async function productPhotos(productId: string): Promise<string[]> {
  const [id, secret] = JSON.parse(open(await get("shop", "")));
  const { data } = await request(
    "/admin/api/2026-10/graphql.json",
    JSON.stringify({ query: photos, variables: { id: productId } }),
    {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": await login(id, secret),
    },
  );
  return (data.product?.media.nodes ?? [])
    .map((m: any) => m.preview?.image?.url)
    .filter((u: unknown): u is string =>
      String(u).startsWith("https://cdn.shopify.com/"),
    )
    .map((u: string) => u + (u.includes("?") ? "&" : "?") + "width=1200");
}
export async function readShop(id: string, secret: string) {
  const access_token = await login(id, secret);
  const time = new Date().toISOString();
  const filter =
    "created_at:>=" +
    new Date(Date.now() - 32 * 86400000).toISOString().slice(0, 10);
  const result: Snapshot = {
    shop: null!,
    time,
    source: "API",
    orders: [],
    variants: [],
  };
  for (const [query, key] of [
    [catalog, "productVariants"],
    [sales, "orders"],
  ] as const) {
    let after = null;
    for (let batch = 0; ; batch++) {
      if (batch > 500) throw Error("Límite de páginas");
      const { data, extensions } = await request(
        "/admin/api/2026-10/graphql.json",
        JSON.stringify({
          query,
          variables: key === "orders" ? { after, filter } : { after },
        }),
        {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": access_token,
        },
      );
      if (data.shop) result.shop = data.shop;
      const page = data[key];
      if (key === "orders") result.orders.push(...page.nodes);
      else
        result.variants.push(
          ...page.nodes.filter((v: any) => v.product.status === "ACTIVE"),
        );
      const t = extensions?.cost?.throttleStatus;
      if (t && t.currentlyAvailable < 500)
        await new Promise((r) =>
          setTimeout(r, (1000 * (500 - t.currentlyAvailable)) / t.restoreRate),
        );
      if (!page.pageInfo.hasNextPage) break;
      after = page.pageInfo.endCursor;
    }
  }
  if (
    result.shop.myshopifyDomain !== host ||
    result.shop.currencyCode !== "EUR"
  )
    throw Error("Tienda no válida");
  return result;
}
export async function sync(credentials?: string[], automatic = false) {
  return db.begin(async (tx) => {
    const [lock] = await tx`select pg_try_advisory_xact_lock(8271) as ok`;
    if (!lock.ok) return false;
    const saved = await get("shop", "");
    if (!credentials && !saved) return false;
    if (automatic && Date.now() - (await get("attempt", 0)) < 900000)
      return false;
    await put("attempt", Date.now());
    try {
      const [id, secret] = credentials ?? JSON.parse(open(saved));
      const data = await readShop(id, secret);
      await tx`insert into kv values('snapshot',${tx.json(data as any)}) on conflict(k) do update set v=excluded.v`;
      if (credentials)
        await tx`insert into kv values('shop',${tx.json(seal(JSON.stringify(credentials)))}) on conflict(k) do update set v=excluded.v`;
      await tx`delete from kv where k='syncError'`;
      await tx`insert into events(label) values('Shopify · Sincronización completada')`;
      return true;
    } catch {
      await put("syncError", true);
      await log(
        "Shopify · Error de sincronización. Se mantienen los últimos datos.",
      );
      return false;
    }
  });
}
