import test from "node:test";
import assert from "node:assert/strict";
import {
  authorization,
  recipient,
  reviewHash,
  graphReply,
  history,
} from "../lib/mail";
import { campaigns, socialReport } from "../lib/meta";
import { post } from "../lib/editorial";
const addr = (address: string) => ({ emailAddress: { address } });
const m = {
  id: "test1234567",
  subject: "Envío",
  from: addr("a@example.org"),
  replyTo: [addr("b@example.org")],
};
test("Envío opcional y una sola dirección de respuesta", () => {
  assert.match(
    new URL(authorization("abc", "def", true)).searchParams.get("scope")!,
    /Mail.Send/,
  );
  assert.equal(recipient(m), "b@example.org");
  assert.equal(recipient({ ...m, replyTo: [] }), "a@example.org");
  assert.equal(recipient({ ...m, replyTo: [m.from, m.from] }), "");
  assert.equal(recipient({ ...m, isDraft: true }), "");
});
test("La revisión queda vinculada al contenido, sesión, destinatario y buzón", () => {
  const hash = reviewHash("s", "store", m, "respuesta");
  for (const other of [
    reviewHash("s", "store", m, "otra"),
    reviewHash("other", "store", m, "respuesta"),
    reviewHash("s", "store", { ...m, replyTo: [] }, "respuesta"),
    reviewHash("s", "other", m, "respuesta"),
    reviewHash("s", "store", { ...m, id: "2" }, "respuesta"),
  ])
    assert.notEqual(hash, other);
});
test("El hilo conserva recibidos y enviados, ordena y excluye borradores y otros hilos", async (t) => {
  const item = {
    conversationId: "hilo",
    from: m.from,
    body: { contentType: "text", content: "hola" },
    receivedDateTime: "2026-12-19",
  };
  t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.equal(
      new URL(url).searchParams.get("$filter"),
      "conversationId eq 'hilo'",
    );
    return Response.json({
      value: [
        { ...item, id: "b" },
        {
          ...item,
          id: "a",
          receivedDateTime: "2026-12-18",
          toRecipients: [m.from],
        },
        { ...item, isDraft: true },
        { ...item, conversationId: "otro" },
      ],
      "@odata.nextLink": "next",
    });
  });
  const result = await history("test", "hilo");
  assert.deepEqual(
    result.items.map((x: any) => x.id),
    ["a", "b"],
  );
  assert.equal(result.partial, true);
});
test("Microsoft recibe solo texto en reply y distingue aceptación, rechazo e incertidumbre", async (t) => {
  let status = 202;
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.equal(
        url,
        "https://graph.microsoft.com/v1.0/me/messages/test1234567/reply",
      );
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(String(options.body)), {
        message: { body: { contentType: "Text", content: "hola" } },
      });
      return new Response(null, { status });
    },
  );
  assert.equal(await graphReply("test", m.id, "hola"), "accepted");
  status = 403;
  assert.equal(await graphReply("test", m.id, "hola"), "rejected");
  status = 503;
  assert.equal(await graphReply("test", m.id, "hola"), "unknown");
});
test("Meta comprueba el perfil vinculado y no devuelve secretos", async (t) => {
  let username = "kazairo_store";
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/v25.0/me/accounts");
    return Response.json({
      data: [
        {
          id: "1503643272838553",
          name: "Kazairo",
          access_token: "private",
          instagram_business_account: { id: "17841413330285625", username },
        },
      ],
    });
  });
  const result = await socialReport("test");
  assert.equal(result.instagram?.username, username);
  assert.ok(!JSON.stringify(result).includes("private"));
  username = "otra";
  await assert.rejects(socialReport("test"));
});
test("Campañas solo consulta la cuenta configurada", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/v25.0/act_2126968477954144/campaigns");
    return Response.json({
      data: [
        {
          id: "1",
          name: "Primera",
          effective_status: "ACTIVE",
          adsets: {
            data: [
              { daily_budget: "500", effective_status: "ACTIVE" },
              { daily_budget: "900", effective_status: "PAUSED" },
            ],
          },
          ads: { data: [{ effective_status: "PENDING_REVIEW" }] },
          insights: {
            data: [
              {
                spend: "20",
                impressions: "900",
                inline_link_clicks: "12",
                actions: [
                  { action_type: "purchase", value: "2" },
                  { action_type: "omni_purchase", value: "2" },
                ],
              },
            ],
          },
        },
        { id: "2", name: "Sin actividad", effective_status: "PAUSED" },
      ],
    });
  });
  const { items } = await campaigns("test");
  assert.deepEqual(items[0].ads, ["PENDING_REVIEW"]);
  assert.equal(items[0].budget, 5);
  assert.equal(items[0].purchases, 2);
  assert.equal(items[0].cost, 10);
  assert.equal(items[1].spend, 0);
  assert.equal(items[1].cost, null);
});
test("La biblioteca admite referencias Shopify y rechaza enlaces arbitrarios", () => {
  const draft = {
    id: crypto.randomUUID(),
    date: "2026-12-20",
    channel: "Instagram",
    format: "Reel",
    text: "Hola",
  };
  assert.ok(
    post.safeParse({ ...draft, productId: "gid://shopify/Product/123" })
      .success,
  );
  assert.ok(
    !post.safeParse({ ...draft, productId: "https://example.org" }).success,
  );
});

test("Instagram del portfolio se distingue de una vinculación directa", async (t) => {
  let id = "17841413330285625";
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    if (url.pathname === "/v25.0/me/accounts")
      return Response.json({data:[{id:"1503643272838553",name:"Kazairo"}]});
    assert.equal(url.pathname, "/v25.0/1304511438558838/owned_instagram_accounts");
    return Response.json({data:[{id,username:"kazairo_store",media_count:0}]});
  });
  const result = await socialReport("test");
  assert.equal(result.instagram?.direct,false);
  assert.equal(result.instagram?.media,0);
  id = "otro";
  assert.equal((await socialReport("test")).instagram,null);
});
