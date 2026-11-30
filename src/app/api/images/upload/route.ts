import { getDb, newId } from "@/db";
import { guard, requireStaff } from "@/lib/auth";
import { saveImage } from "@/lib/storage";
import { bad, json } from "@/lib/api";

const OK: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

export const POST = guard(async (req: Request) => {
  await requireStaff();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return bad("No file");
  if (!OK[file.type]) return bad("Use JPG, PNG, WEBP or GIF.");
  if (file.size > 8 * 1024 * 1024) return bad("Max file size is 8 MB.");
  let url: string;
  try {
    url = await saveImage(Buffer.from(await file.arrayBuffer()), OK[file.type], file.type);
  } catch (error) {
    console.error("Image upload failed:", error);
    return bad("Image upload failed. Check the R2 credentials, bucket name, and public URL in the server environment.", 502);
  }
  const db = await getDb();
  await db.mediaAssets.insertOne({ _id: newId(), url, source: "upload", alt: file.name.replace(/\.[^.]+$/, ""), attribution: null, createdAt: new Date() });
  return json({ url });
});
