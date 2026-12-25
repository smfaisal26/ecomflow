export const baseUrl = (h) => `${h.get("x-forwarded-proto")?.split(",")[0] || "http"}://${h.get("host")}`;
export const visitorIp = (h) => (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "";
