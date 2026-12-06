import { formatPrice } from "@/lib/format";

/** One priced row in the order message — already resolved to a display name (no Product coupling). */
export interface OrderMessageLine {
  name: string;
  quantity: number;
  lineTotal: number;
}

interface BuildOrderMessageArgs {
  locale: string;
  header: string;
  lines: OrderMessageLine[];
  discount?: { label: string; amount: number };
  totalLabel: string;
  total: number;
  nameFieldLabel: string;
  phoneFieldLabel: string;
  addressFieldLabel: string;
}

/**
 * Builds the plain-text order message the buyer copies from the cart page
 * and pastes into a DM to the shop (Instagram/Telegram) — see
 * CartClient.tsx and OrderMessagePanel.tsx. The site has no checkout
 * backend: this text, plus whatever the buyer fills into the blank
 * name/phone/address lines at the end, is the entire "order" — nothing
 * is submitted to or stored by the site itself.
 */
export function buildOrderMessage({
  locale,
  header,
  lines,
  discount,
  totalLabel,
  total,
  nameFieldLabel,
  phoneFieldLabel,
  addressFieldLabel,
}: BuildOrderMessageArgs): string {
  const itemRows = lines.map(
    (l) => `— ${l.name} × ${l.quantity} — ${formatPrice(l.lineTotal, locale)}`
  );

  const out = [header, "", ...itemRows, ""];

  if (discount && discount.amount > 0) {
    out.push(`${discount.label}: −${formatPrice(discount.amount, locale)}`);
  }
  out.push(`${totalLabel}: ${formatPrice(total, locale)}`);
  out.push("");
  out.push(`${nameFieldLabel}: `);
  out.push(`${phoneFieldLabel}: `);
  out.push(`${addressFieldLabel}: `);

  return out.join("\n");
}
