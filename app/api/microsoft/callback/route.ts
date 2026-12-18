import { NextRequest, NextResponse } from "next/server";
import { finish } from "../../../../lib/mail";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  let status = "error";
  try {
    await finish(
      req.cookies.get("mailFlow")?.value || "",
      q.get("state") || "",
      q.get("code") || "",
    );
    status = "ok";
  } catch {}
  const res = NextResponse.redirect(
    new URL("/?mail=" + status, process.env.APP_ORIGIN),
    303,
  );
  res.headers.set("Cache-Control", "no-store");
  res.cookies.delete("mailFlow");
  return res;
}
