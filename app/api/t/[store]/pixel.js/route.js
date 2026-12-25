import { db } from "@/lib/db";
import { baseUrl } from "@/lib/baseUrl";
import { pixelScript } from "@/lib/pixelScript";
import { pixelReady, capiReady, BROWSER_EVENTS } from "@/lib/tracking";
export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  const { store: id } = await params;
  // ?off=PageView,AddToCart: events this website does not want
  const off = (new URL(req.url).searchParams.get("off") || "").split(",").filter((e) => e === "Purchase" || BROWSER_EVENTS.includes(e));
  const s = await db.store.findUnique({ where: { id } });
  const js = s && pixelReady(s)
    ? pixelScript({
        pixelId: s.metaPixelId, server: capiReady(s), browserPurchase: s.metaPurchaseOn === "PLACED",
        events: BROWSER_EVENTS, off, endpoint: `${baseUrl(req.headers)}/api/t/${s.id}/event`,
      })
    : "/* EcomFlow tracking is off */";
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
