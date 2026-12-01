import { getDb } from "@/db";
import { readiness, releaseIdentifier } from "@/lib/health";
import { validateRuntimeConfig } from "@/lib/runtime-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await readiness({
    validate: () => validateRuntimeConfig(process.env, "runtime"),
    ping: async () => {
      const db = await getDb();
      await db.db.command({ ping: 1, maxTimeMS: 3_000 });
    },
  });
  const body = result.ok
    ? { status: "ready", database: "ok", release: releaseIdentifier() }
    : { status: "not-ready", dependency: result.reason, release: releaseIdentifier() };
  return Response.json(body, {
    status: result.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
