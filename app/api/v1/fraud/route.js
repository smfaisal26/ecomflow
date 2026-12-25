import { storeFromRequest, json, cors } from "@/lib/apiauth";
import { fraudCheck } from "@/lib/fraud";
import { normalizePhone, isValidBdPhone } from "@/lib/phone";
export const dynamic = "force-dynamic";
export const OPTIONS = () => new Response(null, { headers: cors });
export async function GET(req) {
  const store = await storeFromRequest(req);
  if (!store) return json({ ok: false, error: "Invalid API key" }, 401);
  const phone = normalizePhone(new URL(req.url).searchParams.get("phone"));
  if (!isValidBdPhone(phone)) return json({ ok: false, error: "Invalid phone" }, 400);
  return json({ ok: true, ...(await fraudCheck(phone, { storeId: store.id })) });
}
