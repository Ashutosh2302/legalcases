import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { getDocument } from "@/lib/queries";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Sign in first." }, { status: 401 });
  const d = await getDocument(u, Number((await params).id));
  if (!d?.doc.stored_name) return Response.json({ error: "This paper was not found." }, { status: 404 });
  const file = (await one<{ data: ArrayBuffer }>("SELECT data FROM files WHERE name = @name", { name: d.doc.stored_name }))?.data;
  if (!file) return Response.json({ error: "The file is missing from storage." }, { status: 404 });
  return new Response(new Uint8Array(file), { headers: { "content-type": d.doc.mime ?? "application/octet-stream", "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(d.doc.file_name ?? "paper")}`, "cache-control": "private, no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
