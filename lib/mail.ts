import { randomBytes, createHash } from "node:crypto";
import { db, seal, open, get, put, sha, log } from "./db";
const base =
  "https://login.microsoftonline.com/78649636-14ba-4e7f-aefb-b3d150fc4bbb/oauth2/v2.0/";
const client_id = "380b36c8-cacf-496b-9ab6-4d92828075de";
const scopes = (send: boolean) =>
  "User.Read Mail.Read offline_access" + (send ? " Mail.Send" : "");
const redirect_uri = () => process.env.APP_ORIGIN + "/api/microsoft/callback";
const random = () => randomBytes(32).toString("base64url");
export function authorization(state: string, verifier: string, send = false) {
  return (
    base +
    "authorize?" +
    new URLSearchParams({
      client_id,
      scope: scopes(send),
      redirect_uri: redirect_uri(),
      response_type: "code",
      prompt: "select_account",
      state,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    })
  );
}
export async function begin(session: string, send = false) {
  const cookie = random(),
    state = random(),
    verifier = random();
  await put("mailPending", {
    session,
    send,
    hash: sha(cookie + state),
    verifier: seal(verifier),
    until: Date.now() + 600000,
  });
  return { cookie, url: authorization(state, verifier, send) };
}
async function token(fields: Record<string, string>, send = false) {
  const client_secret = open(await get("mailSecret", ""));
  const r = await fetch(base + "token", {
    method: "POST",
    body: new URLSearchParams({
      client_id,
      client_secret,
      scope: scopes(send),
      ...fields,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  const t = await r.json();
  if (!r.ok || !t.access_token) throw Error("token");
  return {
    send: send && String(t.scope).split(/\s+/).includes("Mail.Send"),
    access: t.access_token as string,
    refresh: (t.refresh_token || fields.refresh_token) as string,
    until: Date.now() + Number(t.expires_in) * 1000,
  };
}
async function graph(access: string, path: string) {
  const r = await fetch("https://graph.microsoft.com/v1.0/me" + path, {
    headers: {
      Authorization: "Bearer " + access,
      Prefer: 'outlook.body-content-type="text"',
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error("graph");
  return r.json();
}
export async function messages(access: string) {
  const data = await graph(
    access,
    "/mailFolders/inbox/messages?$top=15&$orderby=receivedDateTime%20desc&$select=id,subject,from,receivedDateTime,isRead",
  );
  return data.value.map((m: any) => ({
    id: m.id,
    subject: m.subject || "Sin asunto",
    from: m.from?.emailAddress?.address || "Sin remitente",
    date: m.receivedDateTime,
    unread: !m.isRead,
  }));
}
export async function finish(cookie: string, state: string, code: string) {
  if (!cookie || !state || !code) throw Error("missing");
  const [p] =
    await db`delete from kv where k='mailPending' and v->>'hash'=${sha(cookie + state)} and exists(select 1 from sessions where id=kv.v->>'session' and expires>now()) returning v`;
  if (!p || p.v.until < Date.now()) throw Error("expired");
  const t = await token(
    {
      grant_type: "authorization_code",
      code,
      code_verifier: open(p.v.verifier),
      redirect_uri: redirect_uri(),
    },
    p.v.send === true,
  );
  if (!t.refresh) throw Error("offline");
  const profile = await graph(t.access, "?$select=mail,userPrincipalName");
  const email = profile.mail || profile.userPrincipalName;
  if (!email) throw Error("profile");
  await messages(t.access);
  await put("mail", seal(JSON.stringify({ ...t, email })));
  await log("Microsoft 365 conectado y lectura verificada");
}
async function account() {
  const old = await get("mail", "");
  let t = JSON.parse(open(old));
  if (t.until < Date.now() + 120000) {
    t = {
      email: t.email,
      ...(await token(
        {
          grant_type: "refresh_token",
          refresh_token: t.refresh,
        },
        t.send === true,
      )),
    };
    const updated =
      await db`update kv set v=${db.json(seal(JSON.stringify(t)))} where k='mail' and v=${db.json(old)} returning k`;
    if (!updated.length) throw Error("retry");
  }
  return t;
}

export async function inbox() {
  return messages((await account()).access);
}
export async function mailState() {
  const saved = await get("mail", "");
  if (!saved) return { mailbox: "", canSend: false };
  const t = JSON.parse(open(saved));
  return { mailbox: t.email, canSend: t.send === true };
}
const draftKey = (email: string, id: string) =>
  "draft:" + sha(email + "|" + id);
const address = (r: any) => String(r?.emailAddress?.address || "");
export function recipient(m: any) {
  const from = address(m.from);
  const to = m.replyTo?.length ? address(m.replyTo[0]) : from;
  if (
    m.isDraft ||
    m.replyTo?.length > 1 ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(to) ||
    !from
  )
    return "";
  return to;
}
const bodyText = (m: any) =>
  m.body?.contentType?.toLowerCase() === "text"
    ? String(m.body.content || "").slice(0, 20000)
    : "";
async function original(access: string, id: string) {
  const m = await graph(
    access,
    "/mailFolders/inbox/messages/" +
      encodeURIComponent(id) +
      "?$select=id,body,subject,conversationId,from,replyTo,isDraft,receivedDateTime,internetMessageId",
  );
  if (m.id !== id) throw Error("message");
  return m;
}
export async function history(access: string, conversation: string) {
  const query = new URLSearchParams({
    $filter: "conversationId eq '" + conversation.replaceAll("'", "''") + "'",
    $select:
      "id,from,toRecipients,subject,receivedDateTime,body,isDraft,conversationId",
    $top: "50",
  });
  const r = await graph(access, "/messages?" + query);
  const items = r.value
    .filter((m: any) => !m.isDraft && m.conversationId === conversation)
    .map((m: any) => ({
      id: m.id,
      from: address(m.from),
      to: (m.toRecipients || []).map(address).join(", "),
      date: m.receivedDateTime,
      text: bodyText(m),
    }))
    .sort((a: any, b: any) => Date.parse(a.date) - Date.parse(b.date));
  return { items, partial: !!r["@odata.nextLink"] };
}
const dispatchKey = (email: string, m: any) =>
  "dispatch:" + sha(email + "|" + (m.internetMessageId || m.id));
export async function readMail(id: string) {
  const t = await account(),
    m = await original(t.access, id);
  const saved = await get(draftKey(t.email, id), "");
  const thread = m.conversationId
    ? await history(t.access, m.conversationId).catch(() => null)
    : null;
  return {
    text: bodyText(m),
    draft: saved ? open(saved) : "",
    thread,
    recipient: recipient(m),
    dispatch: await get(dispatchKey(t.email, m), null),
  };
}
export async function saveDraft(id: string, text: string) {
  const t = await account(),
    key = draftKey(t.email, id);
  if (text.trim()) await put(key, seal(text));
  else await db`delete from kv where k=${key}`;
}
export function reviewHash(
  session: string,
  email: string,
  m: any,
  text: string,
) {
  return sha(
    JSON.stringify([
      session,
      email,
      m.id,
      m.internetMessageId,
      m.subject,
      address(m.from),
      recipient(m),
      text,
    ]),
  );
}
export async function reviewReply(session: string, id: string) {
  const t = await account();
  if (!t.send) throw Error("permission");
  const m = await original(t.access, id),
    to = recipient(m);
  const text = open(await get(draftKey(t.email, id), ""));
  if (!text.trim() || !to || (await get(dispatchKey(t.email, m), null)))
    throw Error("invalid");
  const ticket = random();
  await db`delete from kv where k like 'review:%' and (v->>'until')::bigint < ${Date.now()}`;
  await put("review:" + session, {
    hash: reviewHash(session, t.email, m, text),
    ticket: sha(ticket),
    until: Date.now() + 300000,
  });
  return { ticket, to, from: t.email, subject: m.subject, text };
}
export async function graphReply(access: string, id: string, text: string) {
  const r = await fetch(
    "https://graph.microsoft.com/v1.0/me/messages/" +
      encodeURIComponent(id) +
      "/reply",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + access,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: { body: { contentType: "Text", content: text } },
      }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );
  return r.status === 202
    ? "accepted"
    : r.status >= 400 && r.status < 500 && r.status !== 408
      ? "rejected"
      : "unknown";
}
export async function approveReply(
  session: string,
  id: string,
  ticket: string,
) {
  const t = await account();
  if (!t.send) throw Error("permission");
  const m = await original(t.access, id),
    key = draftKey(t.email, id),
    saved = await get(key, "");
  const text = open(saved),
    hash = reviewHash(session, t.email, m, text),
    dispatch = dispatchKey(t.email, m);
  if (!recipient(m) || !text.trim()) throw Error("invalid");
  const at = new Date().toISOString();
  const claimed = await db`with approved as (
 delete from kv where k=${"review:" + session} and v->>'ticket'=${sha(ticket)} and v->>'hash'=${hash}
 and (v->>'until')::bigint > ${Date.now()} and exists(select 1 from kv where k=${key} and v=${db.json(saved)})
 returning k)
 insert into kv(k,v) select ${dispatch},${db.json({ at, status: "unknown" })} from approved
 on conflict(k) do nothing returning k`;
  if (!claimed.length) throw Error("expired");
  const status = await graphReply(t.access, id, text).catch(() => "unknown");
  if (status === "rejected") await db`delete from kv where k=${dispatch}`;
  else await put(dispatch, { at, status });
  await log(
    status === "accepted"
      ? "Respuesta aprobada y aceptada por Microsoft"
      : status === "rejected"
        ? "Microsoft rechazó la respuesta"
        : "Envío sin confirmar · comprobar Outlook",
  );
  return { status, at };
}
