// Usage: npm run promote-admin   (makes SUPER_ADMIN_EMAIL a super admin)
// On cPanel: Setup Node.js App -> Run JS script -> promote-admin
const path = require("path");
try { process.loadEnvFile(path.join(__dirname, "..", ".env")); } catch {}
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "..", "ecomflow-data"));
process.env.DATABASE_URL ||= "file:" + path.join(DATA_DIR, "prod.db");
// Pick the Linux engine explicitly (engine auto-detection can fail in cPanel's script runner)
const fs = require("fs");
const clientDir = path.dirname(require.resolve(".prisma/client/index.js"));
const engine = ["debian-openssl-1.1.x", "rhel-openssl-1.1.x", "debian-openssl-3.0.x", "rhel-openssl-3.0.x", "rhel-openssl-1.0.x"]
  .map((t) => path.join(clientDir, "libquery_engine-" + t + ".so.node")).find((f) => fs.existsSync(f));
if (engine && !process.env.PRISMA_QUERY_ENGINE_LIBRARY) process.env.PRISMA_QUERY_ENGINE_LIBRARY = engine;
console.log("engine:", engine);
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();
(async () => {
  const email = String(process.env.SUPER_ADMIN_EMAIL || "").trim().toLowerCase();
  console.log("SUPER_ADMIN_EMAIL =", email || "(not set)");
  if (email) {
    const r = await db.user.updateMany({ where: { email }, data: { isSuperAdmin: true } });
    console.log("updated:", r.count);
  }
  const users = await db.user.findMany({ select: { email: true, isSuperAdmin: true } });
  console.log(users.map((u) => u.email + (u.isSuperAdmin ? " [SUPER ADMIN]" : "")).join("\n"));
  await db.$disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
