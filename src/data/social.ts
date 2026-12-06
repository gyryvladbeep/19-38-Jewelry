/**
 * Social-media destinations for the no-backend order flow — see
 * CartClient.tsx ("Сделать заказ") and the Contact page
 * (src/app/[locale]/contact/page.tsx). Centralized here so the real
 * links only need to change in one place.
 *
 * The site collects no customer data itself: the cart's order message is
 * copied by the buyer and sent directly to one of these, so there is no
 * form submission and nothing is stored server-side. See privacy page
 * copy in messages/ru.json / messages/en.json.
 */

/** The shop's Instagram profile — shown in the footer and Contact page. */
export const INSTAGRAM_PROFILE_URL =
  "https://www.instagram.com/19.38_jewelry?hvrq=MW1jaDI1dnAxcnh2Yw%3D%3D&utm_source=qr";

/** Opens Instagram's own "message me" flow directly, skipping the profile page. */
export const INSTAGRAM_DM_URL = "https://ig.me/m/19.38_jewelry";

/**
 * Set this once a real Telegram account/channel exists for orders (e.g.
 * "https://t.me/your_username"), and the Telegram button reappears
 * everywhere automatically. null hides it — see README.md.
 */
export const TELEGRAM_DM_URL: string | null = null;

export const SHOP_EMAIL = "1938jewshop@gmail.com";
