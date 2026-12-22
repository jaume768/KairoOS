export type Product = {
  id: string;
  title: string;
  status: string;
  featuredMedia?: { preview?: { image?: { url: string } } };
};
export type Variant = {
  id: string;
  title: string;
  product: Product;
  price: string;
  inventoryQuantity: number | null;
  inventoryItem: { tracked: boolean };
};
export type Order = {
  id: string;
  name: string;
  createdAt: string;
  test: boolean;
  cancelledAt: string | null;
  displayFinancialStatus: string;
  displayFulfillmentStatus: string;
  fulfillments?: {
    status: string;
    trackingInfo: {
      company: string | null;
      number: string | null;
      url: string | null;
    }[];
  }[];
  currentTotalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
  currentTotalTaxSet: { shopMoney: { amount: string } };
  lineItems: {
    pageInfo: { hasNextPage: boolean };
    nodes: {
      currentQuantity: number;
      title?: string;
      variantTitle?: string | null;
      product: { id: string } | null;
    }[];
  };
};
export type Snapshot = {
  shop: { name: string; currencyCode: string; myshopifyDomain: string };
  time: string;
  source: string;
  variants: Variant[];
  orders: Order[];
};
export type Costs = {
  unit: Record<string, number>;
  delivery: number | null;
  percent: number | null;
  fixed: number | null;
  ads: Record<string, number>;
};
// Tarifas de la tienda en Shopify para todas las zonas. Actualizar si cambian.
export const shippingFee = 9.99;
export const freeShippingFrom = 110;
// El gasto anotado a mano para un día prevalece sobre el importado de Meta.
export const withAds = (c: Costs, daily?: Record<string, number>): Costs => ({
  ...c,
  ads: { ...daily, ...c.ads },
});
export const blank: Costs = {
  unit: {},
  delivery: null,
  percent: null,
  fixed: null,
  ads: {},
};
export const euros = (v: number | null) =>
  v == null
    ? "—"
    : new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: "EUR",
      }).format(v);
export function group(variants: Variant[]) {
  const map = new Map<string, Variant[]>();
  for (const v of variants) {
    const a = map.get(v.product.id) || [];
    a.push(v);
    map.set(v.product.id, a);
  }
  return [...map.values()]
    .map((vs) => ({
      ...vs[0].product,
      vs,
      stock: vs.reduce(
        (s, v) =>
          s + (v.inventoryItem.tracked ? (v.inventoryQuantity ?? 0) : 0),
        0,
      ),
      price: Math.min(...vs.map((v) => +v.price)),
      image: vs[0].product.featuredMedia?.preview?.image?.url,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
export const day = (date: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(date);
export function summary(data: Snapshot, c: Costs, n: number) {
  const at = new Date(data.time);
  const dates = Array.from({ length: n }, (_, i) =>
    new Date(Date.parse(day(at) + "T12:00Z") - (n - 1 - i) * 86400000)
      .toISOString()
      .slice(0, 10),
  );
  const bars = dates.map((date) => ({ date, value: 0 }));
  const orders = data.orders.filter(
    (o) => !o.test && dates.includes(day(new Date(o.createdAt))),
  );
  const paid = orders.filter(
    (o) =>
      !o.cancelledAt &&
      ["PAID", "PARTIALLY_REFUNDED"].includes(o.displayFinancialStatus),
  );
  let revenue = 0,
    tax = 0,
    goods = 0,
    missing = false;
  for (const o of paid) {
    const amount = +o.currentTotalPriceSet.shopMoney.amount;
    revenue += amount;
    tax += +o.currentTotalTaxSet.shopMoney.amount;
    bars.find((b) => b.date === day(new Date(o.createdAt)))!.value += amount;
    if (o.lineItems.pageInfo.hasNextPage) missing = true;
    for (const line of o.lineItems.nodes) {
      if (!line.currentQuantity) continue;
      const id = line.product?.id;
      if (!id || c.unit[id] == null) missing = true;
      else goods += line.currentQuantity * c.unit[id];
    }
  }
  const ads = dates.reduce((s, d) => s + (c.ads[d] ?? 0), 0);
  const incomplete =
    paid.length > 0 &&
    (missing || c.delivery == null || c.percent == null || c.fixed == null);
  const profit = incomplete
    ? null
    : revenue -
      tax -
      goods -
      paid.length * ((c.delivery ?? 0) + (c.fixed ?? 0)) -
      (revenue * (c.percent ?? 0)) / 100 -
      ads;
  return {
    orders,
    paid: paid.length,
    revenue,
    tax,
    profit,
    ads,
    bars,
    missing,
    goods,
  };
}
export function simulate(price: number, qty: number, id: string, c: Costs) {
  const subtotal = (Math.round(price * 100) * qty) / 100;
  const shipping = subtotal >= freeShippingFrom ? 0 : shippingFee;
  const total = Math.round((subtotal + shipping) * 100) / 100;
  const margin = [c.unit[id], c.delivery, c.fixed, c.percent].some(
    (x) => x == null,
  )
    ? null
    : total -
      c.unit[id] * qty -
      c.delivery! -
      c.fixed! -
      (total * c.percent!) / 100;
  return { shipping, total, margin };
}
