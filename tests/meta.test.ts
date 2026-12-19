import test from "node:test";
import assert from "node:assert/strict";
import { readAds } from "../lib/meta";

test("Meta solo lee la cuenta de Kazairo y filtra la respuesta", async t => {
  let id = "act_2126968477954144";
  t.mock.method(globalThis, "fetch", async (url:URL, init:RequestInit) => {
    assert.equal(url.origin, "https://graph.facebook.com");
    assert.equal(init.method ?? "GET", "GET");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer exampleToken");
    assert.ok(!url.href.includes("exampleToken"));
    return Response.json({id, name:"Kazairo ads", currency:"EUR", token:"exampleToken",
      insights:{data:[{spend:"12", clicks:23, impressions:1000, date_start:"2026-12-01",date_stop:"2026-12-07"}]}});
  });
  const report = await readAds("exampleToken");
  assert.match(report.summary, /12 EUR/);
  assert.ok(!JSON.stringify(report).includes("exampleToken"));
  id = "act_1";
  await assert.rejects(readAds("exampleToken"), /Cuenta/);
});
