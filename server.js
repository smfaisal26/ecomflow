// Startup file for cPanel "Setup Node.js App" (Phusion Passenger) or any Node host.
// - Data (database + secrets) lives OUTSIDE the code folder, so code updates never touch it.
// - Secrets are generated automatically on first start.
// - Database tables are created/updated automatically on every start.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

// Settings such as SUPER_ADMIN_EMAIL / PAYMENT_BKASH_NUMBER from .env next to this file
try { process.loadEnvFile(path.join(__dirname, ".env")); } catch {}

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "ecomflow-data"));
fs.mkdirSync(DATA_DIR, { recursive: true });

function secretFile(name) {
  const f = path.join(DATA_DIR, name);
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  return fs.readFileSync(f, "utf8").trim();
}
process.env.AUTH_SECRET ||= secretFile(".auth-secret");
process.env.CRON_SECRET ||= secretFile(".cron-secret");
process.env.DATABASE_URL ||= "file:" + path.join(DATA_DIR, "prod.db").replace(/\\/g, "/");
process.env.NODE_ENV = "production";

// Run Prisma through node (works even where node_modules/.bin is not executable)
function prisma(...args) {
  execFileSync(process.execPath, [require.resolve("prisma/build/index.js"), ...args], { cwd: __dirname, env: process.env, stdio: "inherit" });
}
try {
  const generated = path.join(path.dirname(require.resolve("prisma/package.json")), "..", ".prisma", "client", "schema.prisma");
  if (!fs.existsSync(generated)) prisma("generate");
} catch (e) {
  console.error("Prisma generate failed:", e.message);
}
try {
  prisma("db", "push", "--skip-generate");
} catch (e) {
  console.error("Database setup failed:", e.message);
}

const { createServer } = require("http");
const next = require("next");
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();
app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(process.env.PORT || 3000, () => {
    console.log("EcomFlow running on port " + (process.env.PORT || 3000));
  });
});
