type Env = Record<string, string | undefined>;

export function readBootstrapAdmin(env: Env = process.env) {
  const email = env.ADMIN_LOGIN?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD?.trim();
  if (!email || /\s/.test(email)) throw new Error("ADMIN_LOGIN must be explicitly set to a login identifier without whitespace.");
  if (!password || password.length < 12) throw new Error("ADMIN_PASSWORD must be explicitly set and contain at least 12 characters.");
  return { email, password };
}
