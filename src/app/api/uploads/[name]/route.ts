import { readFile } from "node:fs/promises";
import path from "node:path";
import { resolveStorageConfig } from "@/lib/runtime-config";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[\w.-]+$/.test(name)) return new Response("Not found", { status: 404 });
  try {
    const storage = resolveStorageConfig();
    if (storage.mode !== "local" && storage.mode !== "filesystem") return new Response("Not found", { status: 404 });
    const buf = await readFile(/* turbopackIgnore: true */ path.join(storage.directory, name));
    const ext = name.split(".").pop()!.toLowerCase();
    if (!TYPES[ext]) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": TYPES[ext], "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
