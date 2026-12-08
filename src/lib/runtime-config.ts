import path from "node:path";

type Env = Record<string, string | undefined>;
export type StorageConfig =
  | { mode: "r2"; accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string; publicUrl: string; prefix: string }
  | { mode: "cloudinary"; cloudName: string; uploadPreset: string; prefix: string }
  | { mode: "filesystem"; directory: string; publicPath: string }
  | { mode: "local"; directory: string; publicPath: string };

const required = (env: Env, key: string, errors: string[]) => {
  const value = env[key]?.trim();
  if (!value) errors.push(`${key} is required`);
  return value ?? "";
};

function canonicalUrl(env: Env, errors: string[]) {
  const raw = required(env, "NEXT_PUBLIC_SITE_URL", errors);
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") errors.push("NEXT_PUBLIC_SITE_URL must use https in production");
    if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) errors.push("NEXT_PUBLIC_SITE_URL cannot point to localhost in production");
    if (url.username || url.password) errors.push("NEXT_PUBLIC_SITE_URL cannot contain credentials");
  } catch { errors.push("NEXT_PUBLIC_SITE_URL must be an absolute URL"); }
}

export function resolveStorageConfig(env: Env = process.env, cwd = process.cwd()): StorageConfig {
  const production = env.NODE_ENV === "production";
  const mode = env.STORAGE_MODE?.trim().toLowerCase();
  if (!mode) {
    if (production) throw new Error("STORAGE_MODE must be explicitly configured in production.");
    return { mode: "local", directory: path.resolve(cwd, ".data/uploads"), publicPath: "/api/uploads" };
  }
  const prefix = (env.STORAGE_PREFIX?.trim() || "playsphereworld").replace(/^\/+|\/+$/g, "");
  if (!/^[a-z0-9][a-z0-9/_-]*$/i.test(prefix) || prefix.includes("..")) throw new Error("STORAGE_PREFIX is invalid.");
  if (mode === "r2") {
    const keys = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_PUBLIC_URL"] as const;
    const values = keys.map((key) => env[key]?.trim());
    if (values.some((value) => !value)) throw new Error("R2 storage requires account, access key, secret, bucket and public URL configuration.");
    const publicUrl = new URL(values[4]!);
    if (production && publicUrl.protocol !== "https:") throw new Error("R2_PUBLIC_URL must use https in production.");
    return { mode, accountId: values[0]!, accessKeyId: values[1]!, secretAccessKey: values[2]!, bucket: values[3]!, publicUrl: publicUrl.toString().replace(/\/+$/, ""), prefix };
  }
  if (mode === "cloudinary") {
    const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
    const uploadPreset = env.CLOUDINARY_UPLOAD_PRESET?.trim();
    if (!cloudName || !uploadPreset) throw new Error("Cloudinary storage requires CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET.");
    return { mode, cloudName, uploadPreset, prefix };
  }
  if (mode === "filesystem") {
    const directory = env.UPLOADS_DIR?.trim();
    if (!directory || !path.isAbsolute(directory)) throw new Error("UPLOADS_DIR must be an absolute persistent shared directory.");
    // These are operator-selected runtime paths, not files that belong in the standalone trace.
    const releaseRoot = path.resolve(/* turbopackIgnore: true */ cwd);
    const resolvedDirectory = path.resolve(/* turbopackIgnore: true */ directory);
    const relative = path.relative(releaseRoot, resolvedDirectory);
    if (production && (relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative)))) throw new Error("Production UPLOADS_DIR must live outside the versioned release directory.");
    return { mode, directory: resolvedDirectory, publicPath: "/api/uploads" };
  }
  if (mode === "local" && !production) return { mode, directory: path.resolve(cwd, ".data/uploads"), publicPath: "/api/uploads" };
  throw new Error("STORAGE_MODE must be r2, cloudinary, or filesystem in production.");
}

export function validateRuntimeConfig(env: Env = process.env, purpose: "build" | "runtime" = "runtime") {
  const errors: string[] = [];
  const production = env.NODE_ENV === "production";
  if (production) canonicalUrl(env, errors);
  else if (env.NEXT_PUBLIC_SITE_URL) {
    try { new URL(env.NEXT_PUBLIC_SITE_URL); } catch { errors.push("NEXT_PUBLIC_SITE_URL must be an absolute URL"); }
  }
  required(env, "NEXT_PUBLIC_SITE_NAME", errors);
  if (purpose === "runtime") {
    required(env, "MONGODB_URI", errors);
    required(env, "MONGODB_DB", errors);
    const secret = required(env, "COMMENT_HASH_SECRET", errors);
    if (secret && secret.length < 32) errors.push("COMMENT_HASH_SECRET must contain at least 32 characters");
    try { resolveStorageConfig(env); } catch (error) { errors.push((error as Error).message); }
  }
  const port = env.PORT;
  if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) errors.push("PORT must be between 1 and 65535");
  if (production && env.SEED_DEMO === "true") errors.push("SEED_DEMO cannot be enabled in production");
  if (errors.length) throw new Error(`Invalid application configuration: ${errors.join("; ")}`);
  return { ok: true as const };
}
