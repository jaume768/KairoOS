import test from "node:test";
import assert from "node:assert/strict";
import { tracking, candidate, category } from "../lib/support";
import { post, agenda } from "../lib/editorial";
import type { Order } from "../lib/model";
import { sales } from "../lib/queries";

const shipment = {
  status: "SUCCESS",
  trackingInfo: [
    { company: "Prueba", number: "A", url: "https://example.org/a" },
    { company: "Prueba", number: "B", url: "javascript:alert(1)" },
  ],
};
const order = {
  name: "#3210",
  test: false,
  cancelledAt: null,
  fulfillments: [shipment, { ...shipment, status: "CANCELLED" }],
} as unknown as Order;
test("Consulta de envío con referencia única y dos paquetes", () => {
  assert.match(sales, /trackingInfo/);
  const mail = "¿Dónde está el envío de mi pedido #3210?";
  assert.equal(category(mail), "Envíos");
  const matched = candidate(mail, [order]);
  assert.ok(matched);
  assert.deepEqual(
    tracking(matched).map((t) => t.url),
    ["https://example.org/a", undefined],
  );
});
test("Referencias duplicadas, pedidos cancelados y cargas antiguas", () => {
  assert.equal(candidate("#3210", [order, order]), undefined);
  assert.deepEqual(tracking({ ...order, cancelledAt: "2026-12-19" }), []);
  assert.deepEqual(tracking({ ...order, fulfillments: undefined }), []);
});
const item = post.parse({
  id: "6cb990ff-cbdc-4c8f-8332-f79970f5e080",
  channel: "Instagram",
  format: "Reel",
  date: "2026-12-24",
  text: " Idea ",
});
test("El calendario ordena por fecha y filtra por red", () => {
  const items = [
    item,
    post.parse({ ...item, date: "2026-12-22", channel: "Facebook" }),
  ];
  assert.equal(agenda(items, "")[0].channel, "Facebook");
  assert.deepEqual(agenda(items, "Instagram"), [item]);
  assert.equal(item.text, "Idea");
});
test("Rechaza fechas inexistentes, textos vacíos, canales y acciones ajenas", () => {
  for (const change of [
    { date: "2026-02-29" },
    { text: " " },
    { text: "a".repeat(2201) },
    { channel: "Otro" },
    { publish: true },
    { id: "mail" },
  ])
    assert.equal(post.safeParse({ ...item, ...change }).success, false);
});
