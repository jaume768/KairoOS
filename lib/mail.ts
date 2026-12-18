import { randomBytes, createHash } from "node:crypto";
import { db, seal, open, get, put, sha, log } from "./db";
const base =
  "https://login.microsoftonline.com/78649636-14ba-4e7f-aefb-b3d150fc4bbb/oauth2/v2.0/";
const client_id = "380b36c8-cacf-496b-9ab6-4d92828075de";
const scope = "User.Read Mail.Read offline_access";
const redirect_uri = () => process.env.APP_ORIGIN + "/api/microsoft/callback";
const random = () => randomBytes(32).toString("base64url");
export function authorization(state: string, verifier: string) {
  return (
    base +
    "authorize?" +
    new URLSearchParams({
      client_id,
      scope,
      redirect_uri: redirect_uri(),
      response_type: "code",
      prompt: "select_account",
      state,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    })
  );
}
export async function begin(session: string) {
  const cookie = random(),
    state = random(),
    verifier = random();
  await put("mailPending", {
    session,
    hash: sha(cookie + state),
    verifier: seal(verifier),
    until: Date.now() + 600000,
  });
  return { cookie, url: authorization(state, verifier) };
}
async function token(fields: Record<string, string>) {
  const client_secret = open(await get("mailSecret", ""));
  const r = await fetch(base + "token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, scope, ...fields }),
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  const t = await r.json();
  if (!r.ok || !t.access_token) throw Error("token");
  return {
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
  const t = await token({
    grant_type: "authorization_code",
    code,
    code_verifier: open(p.v.verifier),
    redirect_uri: redirect_uri(),
  });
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
      ...(await token({
        grant_type: "refresh_token",
        refresh_token: t.refresh,
      })),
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
async function draftKey(id: string) {
  const t = await account();
  return { key: "draft:" + sha(t.email + "|" + id), access: t.access };
}
export async function readMail(id: string) {
  const { key, access } = await draftKey(id);
  const m = await graph(
    access,
    "/messages/" + encodeURIComponent(id) + "?$select=body",
  );
  const saved = await get(key, "");
  return {
    text:
      m.body?.contentType?.toLowerCase() === "text"
        ? m.body.content.slice(0, 20000)
        : "",
    draft: saved ? open(saved) : "",
  };
}
export async function saveDraft(id: string, text: string) {
  const { key } = await draftKey(id);
  if (text.trim()) await put(key, seal(text));
  else await db`delete from kv where k=${key}`;
}
