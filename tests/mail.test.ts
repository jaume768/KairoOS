import test from "node:test";
import assert from "node:assert/strict";
import { authorization, messages, finish } from "../lib/mail";
test("Microsoft vincula el retorno a PKCE con permisos de lectura", async () => {
  process.env.APP_ORIGIN = "https://admin.kazairo.com";
  const u = new URL(authorization("abc", "verifier"));
  assert.equal(u.host, "login.microsoftonline.com");
  assert.equal(
    u.searchParams.get("redirect_uri"),
    "https://admin.kazairo.com/api/microsoft/callback",
  );
  assert.equal(
    u.searchParams.get("scope"),
    "User.Read Mail.Read offline_access",
  );
  assert.equal(u.searchParams.get("code_challenge_method"), "S256");
  assert.equal(u.searchParams.get("state"), "abc");
  assert.ok(!u.toString().includes("verifier"));
  await assert.rejects(finish("", "state", "code"));
});
test("La bandeja solo devuelve metadatos", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.equal(options.method ?? "GET", "GET");
      assert.match(url, /mailFolders\/inbox\/messages/);
      return Response.json({
        value: [{ subject: "Prueba", body: "privado", isRead: false }],
      });
    },
  );
  const rows = await messages("mock");
  assert.equal(rows[0].unread, true);
  assert.equal("body" in rows[0], false);
});
import { candidate, category, mask } from "../lib/support";
import type { Order } from "../lib/model";
test("Referencia única y pedido real", () => {
  const orders = [
    { name: "#1234", test: false },
    { name: "#1235", test: true },
  ] as Order[];
  assert.equal(candidate("pedido 1234", orders), orders[0]);
  assert.equal(candidate("#1234 y #1235", orders), undefined);
  assert.equal(candidate("Order #1235", orders), undefined);
});
test("Clasificación y protección básica del fragmento", () => {
  assert.equal(category("Where is my order?"), "Envíos");
  assert.equal(category("Devolución pedido #1234"), "Devoluciones");
  assert.equal(
    mask("#1234 test@example.org https://example.com/abc"),
    "[…] […] […]",
  );
});
