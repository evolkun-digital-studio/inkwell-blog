/** Default public byline. Individual posts can override this in the editor. */
export const DEFAULT_AUTHOR_NAME = (process.env.NEXT_PUBLIC_DEFAULT_AUTHOR_NAME ?? "Rafael").trim() || "Rafael";

type AccountIdentity = { name?: string | null; username?: string | null };

/**
 * Keep a genuinely custom post byline, while replacing legacy bylines that were
 * copied from the admin account name or login username.
 */
export function resolveAuthorName(byline?: string | null, account?: AccountIdentity | null) {
  const candidate = byline?.trim();
  if (!candidate) return DEFAULT_AUTHOR_NAME;

  const normalized = candidate.toLocaleLowerCase();
  const legacyAccountNames = [account?.name, account?.username]
    .map((value) => value?.trim().toLocaleLowerCase())
    .filter(Boolean);

  return legacyAccountNames.includes(normalized) ? DEFAULT_AUTHOR_NAME : candidate;
}
