import { destroySession } from "@/lib/auth";
import { assertSameOrigin, RequestSecurityError } from "@/lib/request-security";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await destroySession();
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof RequestSecurityError) return Response.json({ error: "Request rejected." }, { status: 403 });
    throw error;
  }
}
