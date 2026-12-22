import { day } from "./model";
const account = "2126968477954144";

const range = (days: number) =>
  JSON.stringify({
    since: day(new Date(Date.now() - (days - 1) * 86400000)),
    until: day(new Date()),
  });
const purchases = (row: any) => {
  const find = (type: string) =>
    row?.actions?.find((a: any) => a.action_type === type)?.value;
  return Number(find("omni_purchase") ?? find("purchase") ?? 0);
};

// Gasto diario de los últimos 32 días, hoy incluido, para calcular el resultado.
export async function readAds(token: string) {
  const data = await metaRead(token, "act_" + account, {
    fields: `id,name,currency,insights.time_range(${range(32)}).time_increment(1).limit(40){spend,impressions,clicks,inline_link_clicks,actions,date_start}`,
  });
  if (data.id !== "act_" + account || !data.name || data.currency !== "EUR")
    throw Error("Cuenta");
  const rows: any[] = data.insights?.data ?? [];
  if (data.insights?.paging?.next) throw Error("Páginas");
  const since = day(new Date(Date.now() - 6 * 86400000));
  const week = rows.filter((r) => r.date_start >= since);
  const total = (f: (r: any) => number) => week.reduce((s, r) => s + f(r), 0);
  return {
    name: String(data.name),
    checked: new Date().toISOString(),
    daily: Object.fromEntries(
      rows.map((r) => [String(r.date_start), Number(r.spend)]),
    ) as Record<string, number>,
    summary: week.length
      ? `Últimos 7 días · ${total((r) => +r.spend).toFixed(2)} EUR · ${total((r) => +(r.impressions ?? 0))} impresiones · ${total((r) => +(r.inline_link_clicks ?? 0))} clics en el enlace · ${total(purchases)} compras`
      : "Sin métricas en los últimos 7 días",
  };
}

async function metaRead(
  token: string,
  path: string,
  params: Record<string, string>,
) {
  const url = new URL("https://graph.facebook.com/v25.0/" + path);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error("Meta");
  return response.json();
}
export async function socialReport(token: string) {
  const result = await metaRead(token, "me/accounts", {
    fields:
      "id,name,followers_count,instagram_business_account{id,username,followers_count,media_count}",
    limit: "100",
  });
  const pages = result.data.filter(
    (p: any) => p.id === "1503643272838553" && p.name?.trim().toLowerCase() === "kazairo",
  );
  if (pages.length !== 1) throw Error("Página");
  const page = pages[0];
  let ig = page.instagram_business_account;
  const direct = !!ig;
  if (!direct) {
    const portfolio = await metaRead(token, "1304511438558838/owned_instagram_accounts", {
      fields: "id,username,followers_count,media_count",
      limit: "100",
    }).catch(() => null);
    ig = portfolio?.data?.find((profile: any) => profile.id === "17841413330285625");
  }
  if (ig && ig.id !== "17841413330285625") throw Error("Instagram");
  if (ig && ig.username?.toLowerCase() !== "kazairo_store")
    throw Error("Instagram");
  return {
    page: String(page.name),
    followers: page.followers_count ?? null,
    instagram: ig
      ? {
          direct,
          username: String(ig.username),
          followers: ig.followers_count ?? null,
          media: ig.media_count ?? null,
        }
      : null,
    checked: new Date().toISOString(),
  };
}
const cents = (v: unknown) => (v ? Number(v) / 100 : 0);
export async function campaigns(token: string) {
  const r = await metaRead(token, "act_" + account + "/campaigns", {
    fields: `id,name,effective_status,daily_budget,adsets.limit(50){daily_budget,effective_status},ads.limit(50){effective_status},insights.time_range(${range(7)}){spend,account_currency,impressions,clicks,inline_link_clicks,actions}`,
    limit: "100",
  });
  return {
    partial: !!r.paging?.next,
    items: (r.data as any[]).map((c) => {
      const row = c.insights?.data?.[0],
        spend = Number(row?.spend ?? 0),
        bought = purchases(row);
      const sets = (c.adsets?.data ?? []) as any[];
      return {
        id: String(c.id),
        name: String(c.name),
        status: String(c.effective_status),
        ads: ((c.ads?.data ?? []) as any[]).map((a) =>
          String(a.effective_status),
        ),
        budget:
          cents(c.daily_budget) ||
          sets
            .filter((a) => a.effective_status === "ACTIVE")
            .reduce((s, a) => s + cents(a.daily_budget), 0),
        spend,
        impressions: Number(row?.impressions ?? 0),
        clicks: Number(row?.inline_link_clicks ?? 0),
        purchases: bought,
        cost: bought ? spend / bought : null,
      };
    }),
  };
}

// Consulta automática cada 15 minutos. Ante un error conserva el último informe.
export async function refreshMeta() {
  const { db, get, put, open, log } = await import("./db");
  const saved = await get<{ secret: string } | null>("metaAds", null);
  if (!saved || Date.now() - (await get("metaAttempt", 0)) < 900000) return;
  await put("metaAttempt", Date.now());
  const token = open(saved.secret);
  const failed = await get("metaError", false);
  try {
    const report = await readAds(token);
    await db`update kv set v=jsonb_set(v,'{report}',${db.json(report)}::jsonb) where k='metaAds' and v->>'secret'=${saved.secret}`;
    await db`delete from kv where k='metaError'`;
    if (failed) await log("Meta Ads · Consulta recuperada");
  } catch {
    await put("metaError", true);
    if (!failed)
      await log("Meta Ads · Error de consulta. Se mantienen los últimos datos.");
  }
  const social = await get<{ shared?: boolean } | null>("social", null);
  if (social?.shared) {
    const report = await socialReport(token).catch(() => null);
    if (report)
      await db`update kv set v=jsonb_set(v,'{report}',${db.json(report)}::jsonb) where k='social' and v->>'shared'='true'`;
  }
}
