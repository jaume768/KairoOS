import type { Order } from "./model";
export function category(text: string) {
  if (/reembolso|devolu|refund|return\b|exchange|cambio de talla/i.test(text))
    return "Devoluciones";
  if (
    /roto|dañad|wrong|broken|damaged|missing|incorrect|no (ha )?lleg|lost|cancel|defect/i.test(
      text,
    )
  )
    return "Incidencias";
  if (
    /track|shipping|delivery|env[ií]o|seguimiento|entrega|where is/i.test(text)
  )
    return "Envíos";
  if (/pedido|order|#\d{3,}/i.test(text)) return "Pedidos";
  if (/size|talla|stock|jersey|camiseta/i.test(text)) return "Producto";
  return "Otros";
}
export function candidate(text: string, orders: Order[]) {
  const ids = new Set(
    Array.from(
      text.matchAll(
        /(?:#|\b(?:order|pedido)\s+(?:n[ºo.]?\s*)?#?)(\d{3,12})\b/gi,
      ),
      (m) => m[1],
    ),
  );
  if (ids.size !== 1) return;
  const matches = orders.filter(
    (o) => !o.test && ids.has(o.name.replace(/^#/, "")),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
export function mask(text: string) {
  return text.replace(
    /https?:\/\/\S+|\S+@\S+|\+?\d[\d ().-]{5,}\d|#\d+/gi,
    "[…]",
  );
}

export function secureLink(value: string | null) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    return;
  }
}

export function tracking(order: Order) {
  if (order.cancelledAt || order.test) return [];
  return (order.fulfillments ?? [])
    .filter((f) => f.status === "SUCCESS")
    .flatMap((f) => f.trackingInfo)
    .map((t) => ({ ...t, url: secureLink(t.url) }))
    .filter((t) => t.number || t.url);
}
