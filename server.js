// Startup file for cPanel "Setup Node.js App" (Phusion Passenger) or any Node host.
// - Data (database + secrets) lives OUTSIDE the code folder, so code updates never touch it.
// - Secrets are generated automatically on first start.
// - Database tables are created/updated automatically on every start.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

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

try {
  execFileSync(process.execPath, [require.resolve("prisma/build/index.js"), "db", "push", "--skip-generate"], {
    cwd: __dirname, env: process.env, stdio: "inherit",
  });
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
