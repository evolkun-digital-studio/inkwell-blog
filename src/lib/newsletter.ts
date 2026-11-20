import { z } from "zod";

/** Shared by the newsletter form (client-side checks) and /api/newsletter (authoritative). */
export const NewsletterSchema = z.object({
  email: z.string().trim().max(200, "email").email("email"),
  consent: z.literal(true, { message: "consent" }),
  locale: z.enum(["en", "nl", "fr"]).default("en"),
  website: z.string().max(200).optional(), // honeypot — humans never see or fill this
});
export type NewsletterInput = z.infer<typeof NewsletterSchema>;

/** Sign-ups allowed per IP per hour. */
export const NEWSLETTER_LIMIT_PER_HOUR = 5;
