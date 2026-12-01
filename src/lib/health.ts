type ReadinessDependencies = {
  validate: () => void;
  ping: () => Promise<void>;
  timeoutMs?: number;
};

export function releaseIdentifier(env: Record<string, string | undefined> = process.env) {
  const value = env.RELEASE_COMMIT || env.GITHUB_SHA || env.VERCEL_GIT_COMMIT_SHA;
  return value && /^[a-zA-Z0-9._-]{7,80}$/.test(value) ? value : null;
}

export async function readiness(dependencies: ReadinessDependencies) {
  const timeoutMs = dependencies.timeoutMs ?? 5_000;
  try {
    dependencies.validate();
  } catch {
    return { ok: false as const, reason: "configuration" as const };
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      dependencies.ping(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("readiness timeout")), timeoutMs);
      }),
    ]);
    return { ok: true as const };
  } catch {
    return { ok: false as const, reason: "database" as const };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
