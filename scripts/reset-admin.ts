export {};
// Locked out? Sets the login ID and password of an admin account (creates one if there is no admin).
// Usage: npm run admin:reset -- <login-id> <new-password>
//    or: npm run admin:reset            (uses ADMIN_LOGIN / ADMIN_PASSWORD from .env)
process.env.SEED_DEMO = "false";
const [login = process.env.ADMIN_LOGIN?.trim(), password = process.env.ADMIN_PASSWORD?.trim()] = process.argv.slice(2);
if (!login || !password || /\s/.test(login) || password.length < 8) {
  console.error("Usage: npm run admin:reset -- <login-id> <new-password>   (no spaces in the ID, password 8+ characters)");
  process.exit(1);
}
const { getDb, newId } = await import("../src/db/index");
const { hashPassword } = await import("../src/lib/password");
const db = await getDb();
const email = login.toLowerCase();
const target = (await db.users.findOne({ email })) ?? (await db.users.findOne({ role: "admin" }, { sort: { createdAt: 1 } }));
if (target) {
  if (await db.users.findOne({ email, _id: { $ne: target._id } })) { console.error(`${email} belongs to another account.`); process.exit(1); }
  await db.users.updateOne({ _id: target._id }, { $set: { email, role: "admin", passwordHash: hashPassword(password) } });
  await db.sessions.deleteMany({ userId: target._id });
  console.log(`✓ ${target.name} can now sign in at /admin/login as ${email}`);
} else {
  await db.users.insertOne({ _id: newId(), name: "Site Admin", username: `admin${Math.floor(Math.random() * 900 + 100)}`, email, role: "admin", passwordHash: hashPassword(password), avatar: null, bio: null, createdAt: new Date() });
  console.log(`✓ created admin ${email}`);
}
process.exit(0);
