// The WordPress plugin asks here which tracking script belongs to its API key
import { storeFromRequest, json, cors } from "@/lib/apiauth";
import { baseUrl } from "@/lib/baseUrl";
import { pixelReady, capiReady } from "@/lib/tracking";
export const dynamic = "force-dynamic";
export const OPTIONS = () => new Response(null, { headers: cors });
export async function GET(req) {
  const s = await storeFromRequest(req);
  if (!s) return json({ ok: false, error: "Invalid API key" }, 401);
  return json({ ok: true, scriptUrl: `${baseUrl(req.headers)}/api/t/${s.id}/pixel.js`, pixel: pixelReady(s), server: capiReady(s) });
}
