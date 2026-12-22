import test from "node:test";
import assert from "node:assert/strict";
import { readAds } from "../lib/meta";
import { blank, day, withAds } from "../lib/model";

test("Meta solo lee la cuenta de Kazairo y filtra la respuesta", async t => {
  let id = "act_2126968477954144";
  t.mock.method(globalThis, "fetch", async (url:URL, init:RequestInit) => {
    assert.equal(url.origin, "https://graph.facebook.com");
    assert.equal(init.method ?? "GET", "GET");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer exampleToken");
    assert.ok(!url.href.includes("exampleToken"));
    return Response.json({id, name:"Kazairo ads", currency:"EUR", token:"exampleToken",
      insights:{data:[{spend:"12", clicks:23, impressions:1000, date_start:day(new Date())}, {spend:"5", impressions:"10", date_start:day(new Date(Date.now()-20*86400000))}]}});
  });
  const report = await readAds("exampleToken");
  assert.match(report.summary, /12\.00 EUR/);
  assert.equal(report.daily[day(new Date())], 12);
  assert.equal(Object.keys(report.daily).length, 2);
  assert.ok(!JSON.stringify(report).includes("exampleToken"));
  id = "act_1";
  await assert.rejects(readAds("exampleToken"), /Cuenta/);
});

test("El gasto anotado a mano sustituye al de Meta ese día", () => {
  const daily = { "2026-12-21": 4, "2026-12-22": 5 };
  const c = withAds({ ...blank, ads: { "2026-12-22": 9 } }, daily);
  assert.deepEqual(c.ads, { "2026-12-21": 4, "2026-12-22": 9 });
  assert.deepEqual(withAds(blank).ads, {});
});
