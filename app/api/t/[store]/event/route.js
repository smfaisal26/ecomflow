// Browser events of a company's website, passed on to that company's pixel from our server
import { after } from "next/server";
import { db } from "@/lib/db";
import { visitorIp } from "@/lib/baseUrl";
import { browserEvent, sendMeta, capiReady, BROWSER_EVENTS } from "@/lib/tracking";
export const dynamic = "force-dynamic";

const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const reply = (status) => new Response(null, { status, headers });
export const OPTIONS = () => reply(204);

// At most 120 events a minute per visitor and company
const hits = new Map();
let windowStart = 0;
function tooMany(key) {
  if (Date.now() - windowStart > 60000) { hits.clear(); windowStart = Date.now(); }
  const n = (hits.get(key) || 0) + 1;
  hits.set(key, n);
  return n > 120;
}

export async function POST(req, { params }) {
  const { store: id } = await params;
  const ip = visitorIp(req.headers);
  if (tooMany(`${id}|${ip}`)) return reply(429);
  if (Number(req.headers.get("content-length") || 0) > 8000) return reply(413);
  let b;
  try { b = JSON.parse((await req.text()).slice(0, 8000)); } catch { return reply(400); }
  const userAgent = req.headers.get("user-agent");
  if (!b || !BROWSER_EVENTS.includes(b.name) || !b.eventId || !userAgent || !/^https?:\/\//.test(b.url)) return reply(400);
  const store = await db.store.findUnique({ where: { id } });
  if (!store || !capiReady(store)) return reply(204);
  const event = browserEvent({ name: b.name, eventId: b.eventId, url: b.url, fbp: b.fbp, fbc: b.fbc, custom: b.custom, ip, userAgent });
  after(() => sendMeta(store, event));
  return reply(204);
}
