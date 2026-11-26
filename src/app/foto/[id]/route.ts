import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return new Response("Não autorizado", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Não encontrado", { status: 404 });
  const [u] = await db().list<{ photo: string | null }>("users", { id }, "photo");
  const m = u?.photo?.match(/^data:(image\/(?:jpeg|webp|png));base64,(.+)$/);
  if (!m) return new Response("Não encontrado", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
