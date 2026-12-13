import { db } from "./db";
// Companies = stores that are not the super admin's own placeholder store
export const companyWhere = { users: { none: { isSuperAdmin: true } } };
export async function packageNames() {
  const pk = await db.package.findMany();
  return Object.fromEntries(pk.map((p) => [p.id, p.name]));
}
