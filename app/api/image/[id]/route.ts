import { NextRequest } from "next/server";
import { z } from "zod";
import { db, sha } from "../../../../lib/db";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const empty = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  const session = sha(req.cookies.get("kairo")?.value || "");
  if (
    !(await db`select id from sessions where id=${session} and expires>now()`)
      .length
  )
    return empty(401);
  const id = z.string().uuid().safeParse((await params).id).data;
  const [row] = id ? await db`select data from images where id=${id}` : [];
  if (!row?.data) return empty(404);
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      ...(req.nextUrl.searchParams.has("descargar")
        ? { "Content-Disposition": `attachment; filename="kazairo-${id!.slice(0, 8)}.jpg"` }
        : {}),
    },
  });
}
