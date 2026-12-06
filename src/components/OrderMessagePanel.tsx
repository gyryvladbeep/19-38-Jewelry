"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { INSTAGRAM_DM_URL, TELEGRAM_DM_URL } from "@/data/social";
import { InstagramIcon, TelegramIcon } from "@/components/icons";

/**
 * Replaces the old "Оформить заказ" -> /order form. There is no checkout
 * backend: the buyer copies this pre-filled message (see
 * src/lib/orderMessage.ts) and sends it themselves via Instagram or
 * Telegram DM, filling in their own name/phone/address in the blank
 * fields at the end — the site never collects or transmits that data.
 */
export default function OrderMessagePanel({ message }: { message: string }) {
  const t = useTranslations("cart");
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (very old browser, or an insecure
      // context) — nothing to recover into here since this isn't a text
      // field; the visitor can still select the textarea text manually.
    }
  }

  return (
    <div className="mt-6 border-t border-line pt-6">
      <p className="text-sm text-ink">{t("messageTitle")}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted">{t("messageHint")}</p>

      <textarea
        readOnly
        value={message}
        rows={8}
        onFocus={(e) => e.currentTarget.select()}
        className="mt-3 w-full resize-none border border-line bg-surface px-3 py-2 text-xs leading-relaxed text-ink outline-none focus:border-ink"
      />

      <button
        type="button"
        onClick={handleCopy}
        className="mt-3 w-full border border-ink px-4 py-2 text-xs uppercase tracking-[0.12em] text-ink hover:bg-ink hover:text-paper"
      >
        {copied ? t("copied") : t("copy")}
      </button>

      <p className="mt-5 text-xs uppercase tracking-[0.1em] text-muted">{t("sendVia")}</p>
      <div className="mt-2 flex gap-2">
        <a
          href={INSTAGRAM_DM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center gap-2 border border-line px-4 py-2 text-xs uppercase tracking-[0.1em] text-ink hover:border-ink"
        >
          <InstagramIcon className="h-4 w-4" />
          Instagram
        </a>
        {TELEGRAM_DM_URL && (
          <a
            href={TELEGRAM_DM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-2 border border-line px-4 py-2 text-xs uppercase tracking-[0.1em] text-ink hover:border-ink"
          >
            <TelegramIcon className="h-4 w-4" />
            Telegram
          </a>
        )}
      </div>
    </div>
  );
}
