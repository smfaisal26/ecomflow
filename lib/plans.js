export const PLANS = {
  FREE:    { name: "Free",    price: 0,    orders: 50,    sms: true, couriers: 1, staff: 1 },
  STARTER: { name: "Starter", price: 990,  orders: 1000,  sms: true, couriers: 3, staff: 3 },
  PRO:     { name: "Pro",     price: 2490, orders: 10000, sms: true, couriers: 3, staff: 10 },
};

export function activePlan(store) {
  if (store.plan !== "FREE" && store.planExpiresAt && new Date(store.planExpiresAt) < new Date()) return "FREE";
  return store.plan;
}

export function monthStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
