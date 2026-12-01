export {};
import { access, cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const distDir = process.env.NEXT_DIST_DIR || ".next";
if (!/^\.[a-z0-9._-]+$/i.test(distDir)) throw new Error("NEXT_DIST_DIR must be a relative dot-directory.");

const standalone = path.resolve(distDir, "standalone");
await access(path.join(standalone, "server.js"));

// Next.js copies these into standalone by default. Runtime secrets must be injected externally.
await Promise.all([".env", ".env.production"].map((name) => rm(path.join(standalone, name), { force: true })));

const runtimeDist = path.join(standalone, distDir);
await mkdir(runtimeDist, { recursive: true });
await cp(path.resolve(distDir, "static"), path.join(runtimeDist, "static"), { recursive: true, force: true });
await cp(path.resolve("public"), path.join(standalone, "public"), { recursive: true, force: true });

console.log(`Prepared secret-free standalone artifact in ${path.relative(process.cwd(), standalone)}.`);
