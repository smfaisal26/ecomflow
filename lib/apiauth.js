import { db } from "./db";
export async function storeFromRequest(req) {
  const key = req.headers.get("x-api-key") || new URL(req.url).searchParams.get("api_key");
  if (!key) return null;
  return db.store.findUnique({ where: { apiKey: key } });
}
export const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, X-API-Key", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
export const json = (data, status = 200) => Response.json(data, { status, headers: cors });
