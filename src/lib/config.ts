import type { Site } from "./schema";

export const PLAGIARISM_MIN_SCORE = Number(process.env.PLAGIARISM_MIN_SCORE ?? 85);
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? "PlaySphereWorld";
/** Publisher info used in structured data. */
export const SITE: Site = { url: SITE_URL, name: SITE_NAME, logo: "/logo.svg" };
