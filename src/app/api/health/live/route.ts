import { releaseIdentifier } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    { status: "live", release: releaseIdentifier() },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
