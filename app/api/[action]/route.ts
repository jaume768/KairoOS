import { post } from "../../../lib/editorial";
import { listImages, startImage } from "../../../lib/images";
import { readAds, campaigns, socialReport } from "../../../lib/meta";
import {
  readMail,
  saveDraft,
  mailState,
  reviewReply,
  approveReply,
} from "../../../lib/mail";
import { draftMail } from "../../../lib/assistant";
import { begin, inbox } from "../../../lib/mail";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, timingSafeEqual, scryptSync } from "node:crypto";
import { TOTP, Secret } from "otpauth";
import QR from "qrcode";
import { z } from "zod";
import { db, get, put, seal, open, sha, log } from "../../../lib/db";
import { sync } from "../../../lib/shop";
import { blank, withAds, type Snapshot } from "../../../lib/model";
import { ask, model } from "../../../lib/assistant";
const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status = 400) => reply({ error }, status);
const money = z.number().min(0).max(10000000);
const costs = z.object({
  unit: z.record(z.string().regex(/^gid:\/\/shopify\/Product\/\d+$/), money),
  delivery: money.nullable(),
  fixed: money.nullable(),
  percent: money.max(100).nullable(),
  ads: z.record(z.string().date(), money),
});
const cred = z.string().trim().min(8).max(500);
const otp = (secret: string) =>
  new TOTP({ issuer: "Kairo OS", label: "Kazairo", secret });
async function passwordOK(password: string) {
  const [salt, h] = (await get("password", process.env.INITIAL_HASH!)).split(
    ":",
  );
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(h, "hex"));
}
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    const { action } = await params;
    const origin = process.env.APP_ORIGIN!;
    if (
      req.headers.get("origin") !== origin ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return fail("Origen no autorizado", 403);
    if (Number(req.headers.get("content-length")) > 200000)
      return fail("Solicitud demasiado grande", 413);
    const body = await req.json();
    const id = sha(req.cookies.get("kairo")?.value || "");
    const options = {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "strict" as const,
      path: "/",
    };
    if (action === "login") {
      await db`delete from attempts where at<now()-interval '10 minutes'`;
      const [a] = await db`select count(*) as n from attempts`;
      if (+a.n >= 10)
        return fail("Demasiados intentos. Espera 10 minutos.", 429);
      await db`insert into attempts default values`;
      const pass = z.string().max(256).parse(body.password);
      if (!(await passwordOK(pass)))
        return fail("Credenciales incorrectas", 401);
      const secret = await get("otp", "");
      if (secret && !body.code) return reply({ code: true });
      if (
        secret &&
        otp(open(secret)).validate({ token: String(body.code), window: 1 }) ===
          null
      )
        return fail("Código incorrecto", 401);
      const token = randomBytes(32).toString("hex");
      await db`delete from attempts`;
      await db`delete from sessions where expires<now() or id=${id}`;
      await db`insert into sessions values(${sha(token)},now()+interval '8 hours')`;
      await log("Inicio de sesión");
      const res = reply({ ok: true });
      res.cookies.set("kairo", token, { ...options, maxAge: 28800 });
      return res;
    }
    if (
      !(await db`select id from sessions where id=${id} and expires>now()`)
        .length
    )
      return fail("Inicia sesión", 401);
    if (action === "logout") {
      await db`delete from sessions where id=${id}`;
      const res = reply({});
      res.cookies.set("kairo", "", { ...options, maxAge: 0 });
      return res;
    }
    if (action === "postIdea") {
      const prompt = z.string().trim().min(1).max(3000).parse(body.prompt);
      const text = await draftMail(prompt, true);
      return text
        ? reply({ text: text.slice(0, 2200) })
        : fail("Revisa la conexión de OpenAI.");
    }
    if (action === "images") return reply({ items: await listImages() });
    if (action === "createImage") {
      const started = await startImage(body);
      return typeof started === "string" ? fail(started) : reply(started);
    }
    if (action === "deleteImage") {
      const image = z.string().uuid().parse(body.id);
      await db`delete from images where id=${image}`;
      await db`update kv set v=v-'imageId' where k like 'editorial:%' and v->>'imageId'=${image}`;
      return reply({});
    }
    if (action === "campaigns") {
      const ads = await get<{ secret: string } | null>("metaAds", null);
      if (!ads) return fail("Conecta Meta Ads en Ajustes.");
      return reply(await campaigns(open(ads.secret)));
    }
    if (action === "socialOff") {
      await db`delete from kv where k='social'`;
      return reply({});
    }
    if (action === "socialConnect" || action === "socialRefresh") {
      const saved = await get<{secret?:string; shared?:boolean} | null>("social", null);
      const connecting = action === "socialConnect";
      const shared = connecting ? body.useAds === true : saved?.shared === true;
      const ads = shared ? await get<{secret:string} | null>("metaAds", null) : null;
      const secret = shared ? ads?.secret : saved?.secret;
      const token = connecting && !shared
        ? z.string().trim().min(40).max(4096).parse(body.token)
        : secret && open(secret);
      if (!token) return fail("Revisa la conexión de Meta en Ajustes.");
      const report = await socialReport(token).catch(() => null);
      if (!report)
        return fail("Revisa el token, los permisos y la página Kazairo.");
      if (shared) {
        const updated = await db`insert into kv(k,v)
          select 'social',${db.json({shared:true,report})} from kv
          where k='metaAds' and v->>'secret'=${secret!}
          and (${connecting} or exists(select 1 from kv where k='social' and v->>'shared'='true'))
          on conflict(k) do update set v=excluded.v returning k`;
        if (!updated.length) return fail("La conexión cambió. Vuelve a intentarlo.");
      } else if (connecting)
        await put("social", { secret: seal(token), report });
      else
        await db`update kv set v=jsonb_set(v,'{report}',${db.json(report)}::jsonb) where k='social' and v->>'secret'=${secret!}`;
      return reply({});
    }
    if (action === "editorial") {
      const rows = await db`select v from kv where k like 'editorial:%'`;
      return reply({ posts: rows.map((row) => post.parse(row.v)) });
    }
    if (action === "savePost") {
      const item = post.parse(body);
      await put("editorial:" + item.id, item);
      return reply(item);
    }
    if (action === "deletePost") {
      const key = "editorial:" + z.string().uuid().parse(body.id);
      await db`delete from kv where k=${key}`;
      return reply({});
    }
    if (action === "metaOff") {
      await db`delete from kv where k in ('metaAds','metaError','metaAttempt') or (k='social' and v->>'shared'='true')`;
      return reply({});
    }
    if (action === "metaConnect" || action === "metaRefresh") {
      const saved = await get<{ secret: string } | null>("metaAds", null);
      const token =
        action === "metaConnect"
          ? z
              .string()
              .trim()
              .min(50)
              .max(4096)
              .regex(/^\S+$/)
              .safeParse(body.token).data
          : saved && open(saved.secret);
      if (!token)
        return fail(
          "Introduce un token de acceso de Meta con permiso ads_read.",
        );
      const report = await readAds(token).catch(() => null);
      if (!report)
        return fail(
          "No se pudo consultar Kazairo ads. Comprueba el token, ads_read y el acceso a la cuenta.",
        );
      if (action === "metaConnect")
        await put("metaAds", { secret: seal(token), report });
      else
        await db`update kv set v=jsonb_set(v,'{report}',${db.json(report)}::jsonb) where k='metaAds' and v->>'secret'=${saved!.secret}`;
      await db`delete from kv where k='metaError'`;
      return reply({});
    }
    const snapshot = await get<Snapshot | null>("snapshot", null);
    if (action === "state")
      return reply({
        social: (await get<{ report: unknown } | null>("social", null))?.report,
        meta: (await get<{ report: unknown } | null>("metaAds", null))?.report,
        metaError: await get("metaError", false),
        mailReady: !!(await get("mailSecret", "")),
        ...(await mailState()),
        snapshot,
        costs: await get("costs", blank),
        connected: !!(await get("shop", "")),
        ai: !!(await get("ai", "")),
        otp: !!(await get("otp", "")),
        initial: !(await get("password", "")),
        syncError: await get("syncError", false),
        events: await db`select at,label from events order by id desc limit 60`,
        model,
      });
    if (action === "mailStart") {
      if (body.secret) await put("mailSecret", seal(cred.parse(body.secret)));
      if (!(await get("mailSecret", "")))
        return fail("Falta el valor del secreto");
      const flow = await begin(id, body.send === "yes");
      const response = reply({ url: flow.url });
      response.cookies.set("mailFlow", flow.cookie, {
        ...options,
        sameSite: "lax",
        maxAge: 600,
      });
      return response;
    }
    if (action === "cancelReview") {
      const ticket = z.string().length(43).parse(body.ticket);
      await db`delete from kv where k=${"review:" + id} and v->>'ticket'=${sha(ticket)}`;
      return reply({});
    }
    if (action === "reviewReply" || action === "approveReply") {
      const messageId = z
        .string()
        .regex(/^[A-Za-z0-9_+=-]{10,1024}$/)
        .parse(body.id);
      if (action === "approveReply" && body.approved !== true)
        return fail("Falta aprobación");
      try {
        return reply(
          action === "reviewReply"
            ? await reviewReply(id, messageId)
            : await approveReply(
                id,
                messageId,
                z.string().length(43).parse(body.ticket),
              ),
        );
      } catch {
        return fail(
          "No se pudo confirmar la operación. Comprueba Enviados en Outlook, el permiso de envío y vuelve a revisar el borrador.",
          409,
        );
      }
    }
    if (action === "readMail" || action === "saveDraft") {
      const msg = z
        .string()
        .regex(/^[A-Za-z0-9_+=-]{10,1024}$/)
        .parse(body.id);
      if (action === "readMail") return reply(await readMail(msg));
      await saveDraft(msg, z.string().max(8000).parse(body.text));
      return reply({ ok: true });
    }
    if (action === "draftMail") {
      const draft = await draftMail(
        z.string().trim().min(1).max(4000).parse(body.text),
      );
      return draft
        ? reply({ draft })
        : fail("No se pudo generar el borrador. Comprueba OpenAI.");
    }
    if (action === "inbox") {
      try {
        return reply({ items: await inbox() });
      } catch {
        return fail(
          "No se pudo leer el buzón. Reintenta o vuelve a conectar Microsoft.",
        );
      }
    }
    if (action === "mailOff") {
      await db`delete from kv where k in ('mail','mailPending','mailSecret')`;
      await log("Microsoft 365 desconectado");
      return reply({});
    }
    if (action === "password") {
      if (!(await passwordOK(cred.parse(body.old))))
        return fail("Contraseña actual incorrecta");
      const pass = z.string().min(12).max(256).parse(body.password);
      const salt = randomBytes(24).toString("hex");
      await put(
        "password",
        salt + ":" + scryptSync(pass, salt, 64).toString("hex"),
      );
      await db`delete from sessions where id<>${id}`;
      await log("Contraseña actualizada");
    } else if (action === "otp") {
      if (await get("otp", "")) return fail("Ya está activado");
      if (!body.code) {
        const secret = new Secret({ size: 20 }).base32;
        await put("pending" + id, seal(secret));
        return reply({ qr: await QR.toDataURL(otp(secret).toString()) });
      }
      const secret = await get("pending" + id, "");
      if (
        !secret ||
        otp(open(secret)).validate({ token: body.code, window: 1 }) === null
      )
        return fail("Código incorrecto");
      await put("otp", secret);
      await db`delete from kv where k like 'pending%'`;
      await db`delete from sessions where id<>${id}`;
      await log("Doble factor activado");
    } else if (action === "costs") {
      await put("costs", costs.parse(body));
      await log("Costes actualizados");
    } else if (action === "shop" || action === "sync") {
      if (
        !(await sync(
          action === "shop"
            ? [cred.parse(body.id), cred.parse(body.secret)]
            : undefined,
        ))
      )
        return fail(
          "Sin actualizar. Comprueba la aplicación, la instalación y los permisos de Shopify o espera si ya se está sincronizando.",
        );
    } else if (action === "ai") {
      const key = cred.parse(body.key);
      const r = await fetch(
        "https://api.openai.com/v1/models/" + encodeURIComponent(model),
        {
          headers: { Authorization: "Bearer " + key },
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!r.ok) return fail("No se pudo verificar el acceso al modelo.");
      await put("ai", seal(key));
      await log("OpenAI conectado");
    } else if (action === "disconnect") {
      const k = z.enum(["shop", "ai"]).parse(body.key);
      await db`delete from kv where k=${k}`;
      await log((k === "shop" ? "Shopify" : "OpenAI") + " desconectado");
    } else if (action === "ask" && snapshot) {
      const answer = await ask(
        z.string().trim().min(1).max(1500).parse(body.question),
        snapshot,
        withAds(
          await get("costs", blank),
          (await get<{ report?: { daily?: Record<string, number> } } | null>("metaAds", null))?.report?.daily,
        ),
        z.union([z.literal(7), z.literal(14), z.literal(30)]).parse(body.days),
      );
      if (!answer)
        return fail("OpenAI no respondió. Revisa la clave y la cuota.");
      return reply({ answer });
    } else return fail("Acción no disponible", 404);
    return reply({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail("Revisa los campos y sus límites.");
    return fail("No se pudo completar la operación. Vuelve a intentarlo.", 503);
  }
}
