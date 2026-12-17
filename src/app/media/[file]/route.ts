import { readUpload } from "@/lib/uploads";

export async function GET(_: Request, { params }: RouteContext<"/media/[file]">) {
  const found = await readUpload((await params).file);
  if (!found) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(found.bytes), {
    headers: {
      "Content-Type": found.type,
      "X-Content-Type-Options": "nosniff",
      // Names are random and never reused, so a photo at an address never changes.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
