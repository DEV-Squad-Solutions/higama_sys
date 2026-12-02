// Regenerates docs/screenshots/*.png from the real app running on demo data.
// Usage (after the backend is migrated + seeded and the frontend is built):
//   node scripts/capture-screenshots.mjs
// Env: API_ORIGIN (default http://127.0.0.1:8000), PORT (default 4173), CENTER (default elsharawy-recovery),
//      CHROME_PATH (optional), STAGING_ADMIN_PASSWORD / STAGING_SPECIALIST_PASSWORD / STAGING_CUSTOMER_PASSWORD / STAGING_SUPER_PASSWORD
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "frontend", "dist");
const out = path.join(root, "docs", "screenshots");
const API = process.env.API_ORIGIN || "http://127.0.0.1:8000";
const PORT = Number(process.env.PORT || 4173);
const CENTER = process.env.CENTER || "elsharawy-recovery";
const pw = (k) => process.env[k] || "Password123!";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json", ".ico": "image/x-icon" };

// Tiny server: the built SPA + a proxy so /v2/api/* reaches Laravel's /api/* (same origin, no CORS setup needed).
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/v2/api/") || url.pathname.startsWith("/storage/")) {
    const target = new URL((url.pathname.startsWith("/storage/") ? url.pathname : url.pathname.replace("/v2/api", "/api")) + url.search, API);
    const p = http.request(target, { method: req.method, headers: { ...req.headers, host: target.host } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    p.on("error", () => { res.writeHead(502); res.end(); });
    return req.pipe(p);
  }
  let f = path.join(dist, decodeURIComponent(url.pathname));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
const B = `http://127.0.0.1:${PORT}`;

let puppeteer;
try { puppeteer = (await import("puppeteer")).default; } catch { puppeteer = (await import("puppeteer-core")).default; }
const browser = await puppeteer.launch({ headless: "new", executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox", "--disable-setuid-sandbox"] });

async function login(identifier, password, slug) {
  const r = await fetch(`${B}/v2/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "X-Center": slug }, body: JSON.stringify({ identifier, password }) });
  if (!r.ok) { console.warn("login failed for", identifier, r.status); return null; }
  return (await r.json()).token;
}
const tokens = {
  admin: await login("admin@staging.test", pw("STAGING_ADMIN_PASSWORD"), CENTER),
  doctor: await login("doctor@staging.test", pw("STAGING_SPECIALIST_PASSWORD"), CENTER),
  client: await login("client@staging.test", pw("STAGING_CUSTOMER_PASSWORD"), CENTER),
  super: await login("super@staging.test", pw("STAGING_SUPER_PASSWORD"), CENTER),
};

const c = (p) => `/c/${CENTER}${p}`;
// [file name, path, who, mode, width]
const PAGES = [
  ["home", "", null], ["services", "/services", null], ["booking", "/book", null], ["gallery", "/gallery", null], ["works", "/works", null], ["about", "/about", null],
  ["login", "/login", null], ["signup", "/signup", null],
  ["client-bookings", "/bookings", "client"], ["client-profile", "/profile", "client"],
  ["admin-bookings", "/admin/bookings", "admin"], ["admin-services", "/admin/services", "admin"], ["admin-schedule", "/admin/schedule", "admin"],
  ["admin-center", "/admin/center", "admin"], ["admin-instructions", "/admin/instructions", "admin"], ["admin-specialists", "/admin/specialists", "admin"],
  ["admin-payments", "/admin/payments", "admin"], ["admin-staff", "/admin/staff", "admin"],
  ["doctor-bookings", "/admin/mybookings", "doctor"], ["doctor-hours", "/admin/myhours", "doctor"],
  ["platform", "/platform", "super"],
];
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith(".png")) fs.rmSync(path.join(out, f));

async function shot(name, route, who, mode, width) {
  const tok = who ? tokens[who] : null;
  if (who && !tok) { console.warn("skip", name, "(no session)"); return; }
  const p = await browser.newPage();
  await p.setViewport({ width, height: width > 600 ? 900 : 844, deviceScaleFactor: 1.25 });
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: mode }]);
  await p.evaluateOnNewDocument((t, who, slug, m) => {
    localStorage.setItem("er_mode", m);
    if (t) { localStorage.setItem(who === "super" ? "er_token:_" : `er_token:${slug}`, t); if (who === "super") localStorage.setItem("er_super", "1"); }
  }, tok, who, CENTER, mode);
  await p.goto(B + c(route), { waitUntil: "networkidle0", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 500));
  await p.screenshot({ path: path.join(out, `${name}.png`), fullPage: false });
  await p.close();
  console.log("shot", name);
}
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
for (const [name, route, who] of PAGES.filter(([n]) => !ONLY.length || ONLY.includes(n))) {
  if (!process.env.DESK) await shot(`${name}-mobile-light`, route, who, "light", 390);
  if (!process.env.DESK) await shot(`${name}-mobile-dark`, route, who, "dark", 390);
}
// desktop views of the main screens
for (const [name, route, who] of PAGES.filter(([n]) => (!ONLY.length || process.env.DESK) && ["home", "booking", "admin-bookings", "platform"].includes(n))) {
  await shot(`${name}-desktop-light`, route, who, "light", 1280);
  await shot(`${name}-desktop-dark`, route, who, "dark", 1280);
}
await browser.close();
server.close();

// Index page: docs/screenshots/README.md (shown on GitHub when the folder is opened)
const files = fs.readdirSync(out).filter((f) => f.endsWith(".png")).sort();
const groups = {};
for (const f of files) { const k = f.replace(/-(mobile|desktop)-(light|dark)\.png$/, ""); (groups[k] ||= []).push(f); }
let md = "# Screenshots\n\n> Generated automatically by `scripts/capture-screenshots.mjs` (GitHub Action: *Update screenshots*). Do not edit by hand.\n> Demo data only. Light and dark, phone (390px) and desktop (1280px).\n\n";
for (const [k, fs_] of Object.entries(groups)) {
  md += `## ${k}\n\n<p>\n` + fs_.map((f) => `  <img src="${f}" alt="${f}" width="${f.includes("desktop") ? 420 : 190}">`).join("\n") + "\n</p>\n\n";
}
fs.writeFileSync(path.join(out, "README.md"), md);
console.log(files.length, "screenshots written to docs/screenshots");
