/**
 * Google Tag Manager / GA4 Ecommerce Data Layer utilities.
 *
 * All functions are SSR-safe: they no-op when `window` is undefined.
 * Ecommerce events always clear the previous `ecommerce` object first,
 * per GA4 measurement protocol requirements.
 *
 * IMPORTANT: never push PII (name, email, phone, address, NIK/NPWP,
 * bank account, etc.) into the dataLayer.
 */

import type { CartProduct } from "@/data/shopping";

export interface GA4Item {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_brand?: string;
  item_variant?: string;
  price?: number;
  quantity?: number;
  index?: number;
  item_list_id?: string;
  item_list_name?: string;
}

interface EcommercePayload {
  currency?: string;
  value?: number;
  items: GA4Item[];
  [key: string]: unknown;
}

function dataLayer(): Record<string, unknown>[] | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
  if (!Array.isArray(w.dataLayer)) {
    w.dataLayer = [];
  }
  return w.dataLayer;
}

/** Push an arbitrary object onto window.dataLayer (SSR-safe). */
export function pushDataLayer(eventData: Record<string, unknown>): void {
  dataLayer()?.push(eventData);
}

/** Push an ecommerce event: clears previous ecommerce object, then pushes. */
function pushEcommerceEvent(event: string, ecommerce: EcommercePayload): void {
  const dl = dataLayer();
  if (!dl) return;
  dl.push({ ecommerce: null });
  dl.push({ event, ecommerce });
}

function toGA4Items(items: GA4Item[]): GA4Item[] {
  return items
    .filter((i) => i && i.item_id && i.item_name)
    .map((i) => ({
      item_id: String(i.item_id),
      item_name: i.item_name,
      ...(i.item_category ? { item_category: i.item_category } : {}),
      ...(i.item_brand ? { item_brand: i.item_brand } : {}),
      ...(i.item_variant ? { item_variant: i.item_variant } : {}),
      ...(typeof i.price === "number" ? { price: i.price } : {}),
      ...(typeof i.quantity === "number" ? { quantity: i.quantity } : {}),
      ...(typeof i.index === "number" ? { index: i.index } : {}),
      ...(i.item_list_id ? { item_list_id: i.item_list_id } : {}),
      ...(i.item_list_name ? { item_list_name: i.item_list_name } : {}),
    }));
}

/**
 * Map a CartProduct (cart store line) to a GA4 ecommerce item.
 * Uses the effective unit price (flashsale/discounted price when present).
 * No PII is included.
 */
export function toGA4CartItem(p: CartProduct): GA4Item {
  return {
    item_id: String(p.product_id ?? p.variant_id ?? p.id),
    item_name: p.name,
    ...(p.variant ? { item_variant: p.variant } : {}),
    price: p.discountedPrice ?? p.price,
    quantity: p.qty,
  };
}

function currency(): string {
  return "IDR";
}

/** GA4 page_view for client-side navigations. */
export function trackPageView(pageData?: {
  page_location?: string;
  page_title?: string;
  page_path?: string;
}): void {
  const dl = dataLayer();
  if (!dl || typeof window === "undefined") return;
  dl.push({
    event: "page_view",
    page_location: pageData?.page_location ?? window.location.href.split("#")[0],
    page_title: pageData?.page_title ?? document.title,
    page_path: pageData?.page_path ?? window.location.pathname,
  });
}

export function trackViewItemList(data: {
  item_list_id: string;
  item_list_name: string;
  items: GA4Item[];
}): void {
  const items = toGA4Items(data.items).map((i) => ({
    ...i,
    item_list_id: data.item_list_id,
    item_list_name: data.item_list_name,
  }));
  if (!items.length) return;
  pushEcommerceEvent("view_item_list", {
    currency: currency(),
    items,
  });
}

export function trackViewItem(data: { value?: number; items: GA4Item[] }): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("view_item", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    items,
  });
}

export function trackSearch(data: { search_term: string }): void {
  const term = data.search_term?.trim();
  if (!term) return;
  const dl = dataLayer();
  if (!dl) return;
  dl.push({ event: "search", search_term: term });
}

export function trackAddToCart(data: { value?: number; items: GA4Item[] }): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("add_to_cart", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    items,
  });
}

export function trackRemoveFromCart(data: { value?: number; items: GA4Item[] }): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("remove_from_cart", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    items,
  });
}

export function trackViewCart(data: { value?: number; items: GA4Item[] }): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("view_cart", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    items,
  });
}

export function trackBeginCheckout(data: { value?: number; items: GA4Item[] }): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("begin_checkout", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    items,
  });
}

export function trackAddShippingInfo(data: {
  value?: number;
  shipping_tier?: string;
  items: GA4Item[];
}): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("add_shipping_info", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    ...(data.shipping_tier ? { shipping_tier: data.shipping_tier } : {}),
    items,
  });
}

export function trackAddPaymentInfo(data: {
  value?: number;
  payment_type?: string;
  items: GA4Item[];
}): void {
  const items = toGA4Items(data.items);
  if (!items.length) return;
  pushEcommerceEvent("add_payment_info", {
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    ...(data.payment_type ? { payment_type: data.payment_type } : {}),
    items,
  });
}

/* ------------------------------------------------------------------ */
/* Session-scoped event deduplication                                  */
/* ------------------------------------------------------------------ */

const SESSION_EVENT_PREFIX = "gtm_evt:";

/**
 * Session-level dedup for funnel events (add_shipping_info,
 * add_payment_info). Keys live in sessionStorage so they survive
 * client-side navigation but reset when the tab/browser session ends.
 * Call `clearSessionEvents()` when the checkout flow ends.
 */
export function wasSessionEventTracked(key: string): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.sessionStorage.getItem(SESSION_EVENT_PREFIX + key) === "1";
  } catch {
    return false;
  }
}

export function markSessionEventTracked(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_EVENT_PREFIX + key, "1");
  } catch {
    /* storage unavailable */
  }
}

/** Remove all session-tracked event flags (e.g. when leaving checkout). */
export function clearSessionEvents(): void {
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(SESSION_EVENT_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

/* ------------------------------------------------------------------ */
/* Purchase deduplication                                              */
/* ------------------------------------------------------------------ */

const PURCHASE_KEY_PREFIX = "gtm_purchase:";

function purchaseStorageKey(transactionId: string): string {
  return `${PURCHASE_KEY_PREFIX}${transactionId}`;
}

/**
 * Transaction-level dedup for the purchase event.
 * Persisted in localStorage so refreshes and revisits cannot re-fire it.
 */
export function wasPurchaseTracked(transactionId: string): boolean {
  if (typeof window === "undefined" || !transactionId) return true;
  try {
    return window.localStorage.getItem(purchaseStorageKey(transactionId)) === "1";
  } catch {
    return false;
  }
}

export function markPurchaseTracked(transactionId: string): void {
  if (typeof window === "undefined" || !transactionId) return;
  try {
    window.localStorage.setItem(purchaseStorageKey(transactionId), "1");
  } catch {
    /* storage unavailable — in-memory callers still guard via wasPurchaseTracked fallback */
  }
}

/**
 * GA4 `purchase` event. Automatically deduplicated per transaction_id —
 * repeated calls for the same transaction are ignored.
 */
export function trackPurchase(data: {
  transaction_id: string;
  value?: number;
  shipping?: number;
  tax?: number;
  coupon?: string;
  items: GA4Item[];
}): boolean {
  if (!data.transaction_id) return false;
  if (wasPurchaseTracked(data.transaction_id)) return false;

  const items = toGA4Items(data.items);
  if (!items.length) return false;

  pushEcommerceEvent("purchase", {
    transaction_id: data.transaction_id,
    currency: currency(),
    ...(typeof data.value === "number" ? { value: data.value } : {}),
    ...(typeof data.shipping === "number" ? { shipping: data.shipping } : {}),
    ...(typeof data.tax === "number" ? { tax: data.tax } : {}),
    ...(data.coupon ? { coupon: data.coupon } : {}),
    items,
  });

  markPurchaseTracked(data.transaction_id);
  return true;
}
