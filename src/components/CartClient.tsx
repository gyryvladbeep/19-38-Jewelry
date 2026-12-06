"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getPromoDiscount } from "@/data/promocodes";
import { CERTIFICATE_SLUG } from "@/data/certificate";
import { formatPrice } from "@/lib/format";
import { buildOrderMessage, type OrderMessageLine } from "@/lib/orderMessage";
import { useStore } from "@/lib/store";
import ProductImagePlaceholder from "@/components/ProductImagePlaceholder";
import { Button } from "@/components/ui/Button";
import OrderMessagePanel from "@/components/OrderMessagePanel";
import { CloseIcon } from "@/components/icons";

export default function CartClient() {
  const locale = useLocale() as "ru" | "en";
  const t = useTranslations("cart");
  const tc = useTranslations("common");
  const tCert = useTranslations("certificate");
  const { cart, setQuantity, removeFromCart, promoCode, setPromoCode, hydrated, getProduct } =
    useStore();
  const [promoInput, setPromoInput] = useState(promoCode ?? "");
  const [promoMessage, setPromoMessage] = useState<string | null>(null);

  // The gift-certificate line (see src/data/certificate.ts) isn't a catalog
  // product, so it's resolved and rendered separately from the lines below
  // — its price is whatever the buyer typed on /certificate, carried on
  // the cart line itself (certificateAmount), not looked up via getProduct.
  const certificateLine = cart.find((line) => line.slug === CERTIFICATE_SLUG);

  const lines = useMemo(
    () =>
      cart
        .filter((line) => line.slug !== CERTIFICATE_SLUG)
        .map((line) => ({ line, product: getProduct(line.slug) }))
        .filter((entry): entry is { line: typeof entry.line; product: NonNullable<typeof entry.product> } =>
          Boolean(entry.product)
        ),
    [cart, getProduct]
  );

  const catalogCartCount = cart.filter((line) => line.slug !== CERTIFICATE_SLUG).length;
  const certificateTotal = certificateLine
    ? certificateLine.certificateAmount! * certificateLine.quantity
    : 0;

  const subtotal =
    lines.reduce((sum, { line, product }) => sum + product.price * line.quantity, 0) +
    certificateTotal;
  const discountRate = promoCode ? getPromoDiscount(promoCode) : 0;
  const discount = Math.round(subtotal * discountRate);
  const total = subtotal - discount;

  const orderMessage = useMemo(() => {
    const messageLines: OrderMessageLine[] = lines.map(({ line, product }) => ({
      name: product[locale].name,
      quantity: line.quantity,
      lineTotal: product.price * line.quantity,
    }));
    if (certificateLine) {
      messageLines.push({
        name: tCert("cartLineName"),
        quantity: certificateLine.quantity,
        lineTotal: certificateTotal,
      });
    }
    return buildOrderMessage({
      locale,
      header: t("messageHeader"),
      lines: messageLines,
      discount: discount > 0 && promoCode ? { label: promoCode, amount: discount } : undefined,
      totalLabel: tc("total"),
      total,
      nameFieldLabel: t("messageNameField"),
      phoneFieldLabel: t("messagePhoneField"),
      addressFieldLabel: t("messageAddressField"),
    });
  }, [lines, certificateLine, certificateTotal, discount, promoCode, total, locale, t, tc, tCert]);

  function applyPromo() {
    const rate = getPromoDiscount(promoInput);
    if (rate > 0) {
      setPromoCode(promoInput.trim().toUpperCase());
      setPromoMessage(tc("promoCode") + ": " + Math.round(rate * 100) + "%");
    } else {
      setPromoCode(null);
      setPromoMessage(null);
    }
  }

  if (!hydrated) return null;

  if (lines.length === 0 && catalogCartCount > 0) {
    // Products haven't finished loading yet (cart has catalog slugs, but
    // getProduct() can't resolve them until /api/products responds) —
    // render nothing rather than flashing an "empty cart" message. The
    // certificate line never depends on this fetch, so it doesn't gate it.
    return null;
  }

  if (lines.length === 0 && !certificateLine) {
    return (
      <div className="container-content py-20 text-center">
        <h1 className="text-3xl">{t("title")}</h1>
        <p className="mt-4 text-muted">{t("empty")}</p>
        <Button href="/catalog" className="mt-8">
          {t("goToCatalog")}
        </Button>
      </div>
    );
  }

  return (
    <div className="container-content py-12 md:py-16">
      <h1 className="text-3xl md:text-4xl">{t("title")}</h1>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_340px]">
        <ul className="divide-y divide-line border-t border-b border-line">
          {lines.map(({ line, product }) => {
            const content = product[locale];
            return (
              <li key={line.slug} className="flex gap-4 py-6">
                <Link href={`/product/${product.slug}`} className="shrink-0">
                  <ProductImagePlaceholder
                    albums={product.albums}
                    pieceNumber={product.pieceNumber}
                    images={product.images}
                    className="w-24"
                    iconClassName="w-8 h-8"
                  />
                </Link>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link href={`/product/${product.slug}`} className="text-sm text-ink">
                        {content.name}
                      </Link>
                      {line.note && (
                        <p className="mt-1 text-xs text-muted">{line.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(line.slug)}
                      aria-label={tc("remove")}
                      className="text-muted hover:text-burgundy"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center border border-line">
                      <button
                        type="button"
                        onClick={() => setQuantity(line.slug, line.quantity - 1)}
                        className="px-3 py-1 text-sm hover:text-burgundy"
                        aria-label="-"
                      >
                        {"−"}
                      </button>
                      <span className="min-w-8 px-2 text-center text-sm">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(line.slug, line.quantity + 1)}
                        className="px-3 py-1 text-sm hover:text-burgundy"
                        aria-label="+"
                      >
                        +
                      </button>
                    </div>
                    <span className="text-sm text-ink">
                      {formatPrice(product.price * line.quantity, locale)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
          {certificateLine && (
            <li className="flex gap-4 py-6">
              <div className="flex w-24 shrink-0 items-center justify-center border border-line bg-burgundy-tint text-xs text-burgundy">
                19:38
              </div>
              <div className="flex flex-1 flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-sm text-ink">{tCert("cartLineName")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(CERTIFICATE_SLUG)}
                    aria-label={tc("remove")}
                    className="text-muted hover:text-burgundy"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center border border-line">
                    <button
                      type="button"
                      onClick={() => setQuantity(CERTIFICATE_SLUG, certificateLine.quantity - 1)}
                      className="px-3 py-1 text-sm hover:text-burgundy"
                      aria-label="-"
                    >
                      {"−"}
                    </button>
                    <span className="min-w-8 px-2 text-center text-sm">
                      {certificateLine.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity(CERTIFICATE_SLUG, certificateLine.quantity + 1)}
                      className="px-3 py-1 text-sm hover:text-burgundy"
                      aria-label="+"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-sm text-ink">{formatPrice(certificateTotal, locale)}</span>
                </div>
              </div>
            </li>
          )}
        </ul>

        <div className="h-fit border border-line p-6">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder={tc("promoCode")}
              className="w-full border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-ink"
            />
            <button
              type="button"
              onClick={applyPromo}
              className="shrink-0 border border-ink px-4 py-2 text-xs uppercase tracking-[0.1em] hover:bg-ink hover:text-paper"
            >
              {tc("apply")}
            </button>
          </div>
          {promoMessage && (
            <p className="mt-2 text-xs text-burgundy">{promoMessage}</p>
          )}

          <div className="mt-6 space-y-2 border-t border-line pt-6 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">{tc("subtotal")}</span>
              <span>{formatPrice(subtotal, locale)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-burgundy">
                <span>{promoCode}</span>
                <span>&minus;{formatPrice(discount, locale)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base text-ink">
              <span>{tc("total")}</span>
              <span>{formatPrice(total, locale)}</span>
            </div>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-muted">{t("orderNote")}</p>

          <OrderMessagePanel message={orderMessage} />
        </div>
      </div>
    </div>
  );
}
