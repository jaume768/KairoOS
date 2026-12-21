const account = "2126968477954144";

export async function readAds(token: string) {
  const url = new URL("https://graph.facebook.com/v25.0/act_" + account);
  url.searchParams.set(
    "fields",
    "id,name,currency,insights.date_preset(last_7d){spend,impressions,clicks,date_start,date_stop}",
  );
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error("Meta");
  const data = await response.json();
  if (data.id !== "act_" + account || !data.name || !data.currency)
    throw Error("Cuenta");
  const row = data.insights?.data?.[0];
  return {
    name: String(data.name),
    checked: new Date().toISOString(),
    summary: row
      ? `${row.date_start} – ${row.date_stop} · ${row.spend} ${data.currency} · ${row.impressions} impresiones · ${row.clicks} clics`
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
export async function campaigns(token: string) {
  const r = await metaRead(token, "act_" + account + "/insights", {
    level: "campaign",
    date_preset: "last_7d",
    fields:
      "campaign_id,campaign_name,spend,account_currency,impressions,clicks",
    limit: "100",
  });
  return {
    partial: !!r.paging?.next,
    items: (r.data as Record<string, unknown>[]).map((c) => ({
      id: String(c.campaign_id),
      name: String(c.campaign_name),
      spend: String(c.spend) + " " + String(c.account_currency),
      impressions: Number(c.impressions),
      clicks: Number(c.clicks),
    })),
  };
}
