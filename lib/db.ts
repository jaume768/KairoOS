import postgres from "postgres";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
export const db = postgres(process.env.DATABASE_URL!, {
  max: 5,
  connect_timeout: 6,
});
export async function get<T>(k: string, fallback: T): Promise<T> {
  const [r] = await db`select v from kv where k=${k}`;
  return r?.v ?? fallback;
}
export async function put(k: string, v: unknown) {
  await db`insert into kv values(${k},${db.json(v as any)}) on conflict(k) do update set v=excluded.v`;
}
export async function log(label: string) {
  await db`insert into events(label) values(${label})`;
}
export const sha = (x: string) => createHash("sha256").update(x).digest("hex");
const key = () => Buffer.from(process.env.MASTER_KEY!, "hex");
export function seal(v: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  return Buffer.concat([
    iv,
    cipher.update(v),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
export function open(v: string) {
  const b = Buffer.from(v, "base64"),
    dec = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  dec.setAuthTag(b.subarray(-16));
  return Buffer.concat([
    dec.update(b.subarray(12, -16)),
    dec.final(),
  ]).toString();
}
