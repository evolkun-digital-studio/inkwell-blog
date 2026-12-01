import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { checkPlagiarism } from "@/lib/plagiarism";
import { bad, json } from "@/lib/api";
import { getSettings } from "@/lib/settings";

const Body = z.object({ content: z.string().max(200000), language: z.enum(["en", "nl", "fr", "ar", "pt"]), postId: z.string().optional() });

export const POST = guard(async (req: Request) => {
  await requireStaff();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Invalid request");
  try {
    const r = await checkPlagiarism(parsed.data.content, parsed.data.language, parsed.data.postId);
    return json({ ...r, threshold: (await getSettings()).plagiarismMin });
  } catch (e) {
    return bad((e as Error).message, 502);
  }
});
