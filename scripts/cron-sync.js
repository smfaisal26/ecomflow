// Cron: node scripts/cron-sync.js https://ecom.10xgrowth.business
const fs = require("fs");
const path = require("path");
const base = process.argv[2] || "https://ecom.10xgrowth.business";
const dataDir = process.env.DATA_DIR || path.join(__dirname, "..", "..", "ecomflow-data");
const secret = fs.readFileSync(path.join(dataDir, ".cron-secret"), "utf8").trim();
fetch(`${base}/api/cron/sync?secret=${secret}`).then((r) => r.text()).then(console.log).catch((e) => console.error(e.message));
