// Online booking: creates a Stripe Checkout page for a group tour and
// returns its address. The price is always worked out here on the server.
// Runs as a Netlify Function at /api/booking/checkout
// Needs STRIPE_SECRET_KEY in Netlify.

import { BOOKING, tourDates, seatsTaken, seatsLeft, stripe, stripeKey, childCents, pickupPoint, json } from "../lib/booking.mjs";

const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 15;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function niceDate(iso) {
  const d = new Date(iso + "T12:00:00Z");
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!stripeKey()) return json({ error: "not_configured" }, 503);

  const site = process.env.URL || new URL(req.url).origin;
  const origin = req.headers.get("origin");
  if (origin) {
    const ok = [site, process.env.DEPLOY_PRIME_URL, new URL(req.url).origin].filter(Boolean)
      .some((u) => { try { return new URL(u).host === new URL(origin).host; } catch { return false; } });
    if (!ok) return json({ error: "forbidden" }, 403);
  }
  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "unknown";
  if (rateLimited(ip)) return json({ error: "too_many_requests" }, 429);

  let body;
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const tourId = String(body.tour || "");
  const city = String(body.city || "");
  const date = String(body.date || "");
  const guests = Math.floor(Number(body.guests));
  const children = Math.floor(Number(body.children || 0));
  const pointId = String(body.point || "");
  const lang = body.lang === "ua" ? "ua" : "en";

  if (body.agree !== true) return json({ error: "terms_not_accepted" }, 400);

  const tour = BOOKING.tours[tourId];
  if (!tour) return json({ error: "bad_tour" }, 400);
  const price = tour.prices[city];
  if (!price) return json({ error: "bad_city" }, 400);
  if (!tourDates(tourId).includes(date)) return json({ error: "bad_date" }, 400);
  if (!(guests >= 1 && guests <= BOOKING.vanSeats)) return json({ error: "bad_guests" }, 400);
  if (!(children >= 0 && children <= guests)) return json({ error: "bad_children" }, 400);
  const hasPoints = ((BOOKING.pickupPoints || {})[city] || []).length > 0;
  const point = pickupPoint(city, pointId);
  if (hasPoints && !point) return json({ error: "bad_point" }, 400);
  const adults = guests - children;

  try {
    const left = seatsLeft(await seatsTaken({ fresh: true }), date, tourId);
    if (guests > left) return json({ error: "sold_out", left }, 409);

    const pointText = point ? `${point.name}${point.time ? ", " + point.time : ""}` : `${city}`;
    const meta = { mat_booking: "1", tour: tourId, date, city, guests: String(guests), children: String(children), point: point ? point.id : "", terms: "accepted", photos: body.photos === true ? "yes" : "no", lang };
    const summary = `${tour.name} · ${date} · ${pointText} · ${guests} ${guests === 1 ? "guest" : "guests"}${children ? ` (${children} under ${BOOKING.childUnderAge})` : ""}`;
    const back = `${site}/book.html?tour=${encodeURIComponent(tourId)}&city=${encodeURIComponent(city)}&date=${date}&guests=${guests}&children=${children}${point ? "&point=" + encodeURIComponent(point.id) : ""}`;
    const product = (who) => ({
      name: `${tour.name} — ${niceDate(date)}${who}`,
      description: `Small group day tour · Pickup and drop-off: ${pointText} · ${tour.parkPass ? "National park pass included" : "National park pass not included"}`,
    });
    const lineItems = {};
    let n = 0;
    if (adults > 0) lineItems[n++] = { quantity: adults, price_data: { currency: "cad", unit_amount: price * 100, product_data: product("") } };
    if (children > 0) lineItems[n++] = {
      quantity: children,
      price_data: { currency: "cad", unit_amount: childCents(price), product_data: product(` · Child under ${BOOKING.childUnderAge} (${BOOKING.childDiscountPercent}% off)`) },
    };
    const params = {
      mode: "payment",
      locale: "auto",
      allow_promotion_codes: "true",
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${site}/booking-success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: back + "&canceled=1",
      line_items: lineItems,
      phone_number_collection: { enabled: "true" },
      custom_fields: {
        0: { key: "leadname", label: { type: "custom", custom: "Lead guest full name" }, type: "text" },
      },
      metadata: meta,
      payment_intent_data: { description: summary, metadata: meta },
    };
    if (BOOKING.paymentNote) params.custom_text = { submit: { message: BOOKING.paymentNote.slice(0, 1200) } };

    const session = await stripe("POST", "/checkout/sessions", params);
    return json({ url: session.url });
  } catch (e) {
    console.error("checkout error:", e.code, e.message);
    return json({ error: "payment_error" }, 502);
  }
};

export const config = { path: "/api/booking/checkout" };
