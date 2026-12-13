// Usage: npm run restart-app
// Stops this app's running Node (lsnode) processes so the web server starts a fresh one
// with the latest code on the next request. Only touches processes whose working
// directory is this app folder.
const fs = require("fs");
const path = require("path");
const appDir = path.resolve(__dirname, "..");
const killed = [];
for (const pid of fs.readdirSync("/proc").filter((p) => /^\d+$/.test(p))) {
  if (Number(pid) === process.pid || Number(pid) === process.ppid) continue;
  try {
    const cmd = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
    const cwd = fs.readlinkSync(`/proc/${pid}/cwd`);
    if (cwd === appDir && /lsnode|server\.js/.test(cmd)) {
      process.kill(Number(pid), "SIGTERM");
      killed.push(`${pid} ${cmd.trim().slice(0, 80)}`);
    }
  } catch {}
}
console.log(killed.length ? "Stopped:\n" + killed.join("\n") : "No running app process found");
