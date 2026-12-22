import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, get, open } from "./db";
import { productPhotos } from "./shop";
import {
  imagePrompt,
  imageTimeout,
  people,
  scenes,
  sizes,
  type Person,
  type Scene,
} from "./scenes";
import type { Snapshot } from "./model";

const productId = z.string().regex(/^gid:\/\/shopify\/Product\/\d+$/);
const keys = <T extends object>(o: T) =>
  Object.keys(o) as [string & keyof T, ...(string & keyof T)[]];
export const imageInput = z
  .object({
    productId,
    scene: z.enum(["", ...keys(scenes)]),
    person: z.enum(["", ...keys(people)]),
    view: z.enum(["frontal", "espalda"]),
    ratio: z.enum(keys(sizes)),
    final: z.boolean(),
    brief: z.string().trim().max(1500),
  })
  .strict();
const daily = 40,
  stored = 200;

// Precio en dólares por millón de tokens de GPT Image 2.6.
export function imageCost(usage: any) {
  const d = usage?.input_tokens_details ?? {};
  return (
    ((d.text_tokens ?? 0) * 5 +
      (d.image_tokens ?? 0) * 8 +
      (usage?.output_tokens ?? 0) * 30) /
    1e6
  );
}
// La escena automática es la que lleva más tiempo sin usarse.
export function nextOption<T extends string>(all: T[], recent: string[]) {
  const age = (x: T) => (recent.includes(x) ? recent.indexOf(x) : Infinity);
  return all.reduce((best, x) => (age(x) > age(best) ? x : best));
}

export async function listImages() {
  await db`update images set error='No terminó. Vuelve a intentarlo.' where data is null and error is null and at<now()-interval '7 minutes'`;
  return db`select id,at,product,scene,person,view,ratio,brief,cost::float8 as cost,error,data is not null as ready from images order by at desc limit ${stored}`;
}

// Responde al momento y genera en segundo plano, la pantalla consulta el estado.
export async function startImage(input: unknown) {
  const r = imageInput.parse(input);
  const secret = await get("ai", "");
  if (!secret) return "Conecta OpenAI en Ajustes.";
  const snapshot = await get<Snapshot | null>("snapshot", null);
  const title = snapshot?.variants.find((v) => v.product.id === r.productId)
    ?.product.title;
  if (!title) return "Elige un producto activo de la tienda.";
  const id = randomUUID();
  const problem = await db.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(8272)`;
    const [n] =
      await tx`select count(*)::int as total, count(*) filter(where at>now()-interval '1 day')::int as today, count(*) filter(where data is null and error is null and at>now()-interval '7 minutes')::int as running from images`;
    if (n.running >= 2) return "Ya hay dos imágenes en marcha. Espera a que terminen.";
    if (n.today >= daily) return `Límite de ${daily} imágenes al día.`;
    if (n.total >= stored)
      return `Hay ${stored} imágenes guardadas. Elimina alguna para continuar.`;
    const recent = await tx`select scene,person from images order by at desc limit 50`;
    r.scene ||= nextOption(
      keys(scenes) as Scene[],
      recent.map((x) => x.scene),
    );
    r.person ||= nextOption(
      keys(people) as Person[],
      recent.map((x) => x.person),
    );
    await tx`insert into images(id,product,scene,person,view,ratio,brief) values(${id},${r.productId},${r.scene},${r.person},${r.view},${r.ratio},${r.brief})`;
    return "";
  });
  if (problem) return problem;
  void generate(id, title, r, open(secret)).catch(async (e) => {
    const known = e instanceof ImageError ? e.message : "";
    console.warn("Imagen no generada", known || e?.name);
    await db`update images set error=${known || "No se pudo generar. Vuelve a intentarlo."} where id=${id}`.catch(
      () => {},
    );
  });
  return { id };
}

class ImageError extends Error {}
async function generate(
  id: string,
  title: string,
  r: z.infer<typeof imageInput>,
  key: string,
) {
  const photos = await productPhotos(r.productId);
  if (!photos.length) throw new ImageError("El producto no tiene fotos en Shopify.");
  const response = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: r.final ? "gpt-image-2.6-sunburst" : "gpt-image-2.6-flare",
      quality: r.final ? "high" : "medium",
      prompt: imagePrompt(title, {
        ...r,
        scene: r.scene as Scene,
        person: r.person as Person,
      }),
      images: photos.map((image_url) => ({ image_url })),
      size: sizes[r.ratio],
      output_format: "jpeg",
      output_compression: 92,
      n: 1,
    }),
    signal: AbortSignal.timeout(imageTimeout),
  });
  const result = await response.json();
  if (!response.ok) {
    const code = String(result.error?.code ?? "");
    throw new ImageError(
      code === "moderation_blocked"
        ? "OpenAI rechazó la imagen por sus normas. Cambia las indicaciones o la escena."
        : /quota|billing/.test(code)
          ? "OpenAI no tiene saldo disponible. Revisa la facturación."
          : response.status === 429
            ? "OpenAI está limitando las peticiones. Espera un minuto."
            : `OpenAI devolvió un error ${response.status}. Vuelve a intentarlo.`,
    );
  }
  const data = Buffer.from(result.data?.[0]?.b64_json ?? "", "base64");
  if (data[0] !== 0xff || data[1] !== 0xd8) throw Error("Imagen");
  await db`update images set data=${data},cost=${imageCost(result.usage)},error=null where id=${id}`;
}
