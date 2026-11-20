import { z } from "zod";

export const CONTACT_SUBJECTS = ["general", "correction", "story", "partnership", "other"] as const;
export type ContactSubject = (typeof CONTACT_SUBJECTS)[number];

/** Shared by the contact form (client-side checks) and /api/contact (authoritative). */
export const ContactSchema = z.object({
  name: z.string().trim().min(1, "name").max(80, "name"),
  email: z.string().trim().max(200, "email").email("email"),
  subject: z.enum(CONTACT_SUBJECTS),
  message: z.string().trim().min(10, "message").max(5000, "message"),
  locale: z.enum(["en", "nl", "fr"]).default("en"),
  website: z.string().max(200).optional(), // honeypot — humans never see or fill this
});
export type ContactInput = z.infer<typeof ContactSchema>;

/** Contact form submissions allowed per IP per hour. */
export const CONTACT_LIMIT_PER_HOUR = 5;
