import { getDb, newId } from "@/db";
import { guard, requireStaff } from "@/lib/auth";
import { saveImage } from "@/lib/storage";
import { bad, json } from "@/lib/api";
import { normalizeUploadedImage } from "@/lib/image-security";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const db = await getDb();
  const rate = await consumeDbRateLimit(db, { namespace: "image-upload", actors: [requestActor(req), `account:${user.id}`], limit: 20, windowMs: 60_000 });
  if (rate.limited) return rateLimitResponse(rate.retryAfter);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return bad("No file");
  let url: string;
  try {
    const image = await normalizeUploadedImage(Buffer.from(await file.arrayBuffer()));
    url = await saveImage(image.buffer, image.ext, image.mime);
  } catch (error) {
    console.error("Image upload failed:", (error as Error).message);
    return bad("Image upload failed or the file is not a safe supported image.", 422);
  }
  await db.mediaAssets.insertOne({ _id: newId(), url, source: "upload", alt: file.name.replace(/\.[^.]+$/, ""), attribution: null, createdAt: new Date() });
  return json({ url });
});
