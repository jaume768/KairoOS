const account = "2126968477954144";

export async function readAds(token: string) {
  const url = new URL("https://graph.facebook.com/v25.0/act_" + account);
  url.searchParams.set("fields", "id,name,currency,insights.date_preset(last_7d){spend,impressions,clicks,date_start,date_stop}");
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error("Meta");
  const data = await response.json();
  if (data.id !== "act_" + account || !data.name || !data.currency) throw Error("Cuenta");
  const row = data.insights?.data?.[0];
  return {
    name: String(data.name), checked: new Date().toISOString(),
    summary: row
      ? `${row.date_start} – ${row.date_stop} · ${row.spend} ${data.currency} · ${row.impressions} impresiones · ${row.clicks} clics`
      : "Sin métricas en los últimos 7 días",
  };
}
