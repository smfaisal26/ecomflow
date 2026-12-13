// Normalise Bangladeshi mobile numbers to 01XXXXXXXXX
export function normalizePhone(raw) {
  let p = String(raw || "").replace(/[^\d]/g, "");
  if (p.startsWith("880")) p = p.slice(2);
  if (p.length === 10 && p.startsWith("1")) p = "0" + p;
  return p;
}
export function isValidBdPhone(p) {
  return /^01[3-9]\d{8}$/.test(p);
}
