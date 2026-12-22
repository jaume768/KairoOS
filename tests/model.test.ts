import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  simulate,
  summary,
  type Snapshot,
  type Order,
} from "../lib/model";
import { readShop } from "../lib/shop";
import { seal, open } from "../lib/db";
const c = {
  unit: { p: 12 },
  fixed: 1,
  percent: 2,
  delivery: 5,
  ads: { "2026-12-18": 3 },
};
const o = {
  createdAt: "2026-12-17T23:15:00Z",
  currentTotalPriceSet: { shopMoney: { amount: "100" } },
  currentTotalTaxSet: { shopMoney: { amount: "15" } },
  displayFinancialStatus: "PAID",
  lineItems: {
    nodes: [{ product: { id: "p" }, currentQuantity: 2 }],
    pageInfo: { hasNextPage: false },
  },
} as Order;
const data = {
  time: "2026-12-18T12:00Z",
  orders: [
    o,
    { ...o, test: true },
    { ...o, cancelledAt: o.createdAt },
    { ...o, displayFinancialStatus: "PENDING" },
  ],
} as Snapshot;
test("Envío en el umbral y dos o tres camisetas", () => {
  assert.equal(simulate(109.99, 1, "p", c).shipping, 9.99);
  assert.equal(simulate(110, 1, "p", c).shipping, 0);
  assert.equal(simulate(34.99, 2, "p", c).total, 79.97);
  assert.equal(simulate(34.99, 3, "p", c).total, 114.96);
});
test("Margen sin duplicar impuestos y excluyendo pruebas, cancelaciones y pendientes", () => {
  const s = summary(data, c, 7);
  assert.equal(s.paid, 1);
  assert.equal(s.bars.at(-1)?.value, 100);
  assert.equal(s.profit, 50);
  assert.equal(summary(data, blank, 30).profit, null);
});
test("El cifrado detecta modificaciones", () => {
  process.env.MASTER_KEY = "01".repeat(32);
  const x = seal("prueba");
  assert.equal(open(x), "prueba");
  assert.throws(() => open((x.startsWith("A") ? "B" : "A") + x.slice(1)));
});
test("Sincronizador con API simulada pagina y evita escrituras", async (t) => {
  let n = 0;
  t.mock.method(globalThis, "fetch", async (url: string, opts: RequestInit) => {
    assert.ok(url.startsWith("https://pmr62y-88.myshopify.com/"));
    if (url.endsWith("access_token"))
      return Response.json({ access_token: "test" });
    const { variables, query } = JSON.parse(String(opts.body));
    assert.match(query, /^query /);
    const key = query.includes("Catalog") ? "productVariants" : "orders";
    n++;
    return Response.json({
      data: {
        shop: {
          currencyCode: "EUR",
          myshopifyDomain: "pmr62y-88.myshopify.com",
        },
        [key]: {
          nodes: key === "orders" ? [o] : [{ product: { status: "ACTIVE" } }],
          pageInfo: { hasNextPage: !variables.after, endCursor: "next" },
        },
      },
    });
  });
  const r = await readShop("sample", "example");
  assert.equal(n, 4);
  assert.equal(r.variants.length, 2);
  assert.equal(r.orders.length, 2);
});
