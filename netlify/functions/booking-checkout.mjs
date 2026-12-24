// Online booking: creates a Stripe Checkout page for a group tour and
// returns its address. The price is always worked out here on the server.
// Runs as a Netlify Function at /api/booking/checkout
// Needs STRIPE_SECRET_KEY in Netlify.

import { BOOKING, tourDates, seatsTaken, seatsLeft, stripe, json } from "../lib/booking.mjs";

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
  if (!process.env.STRIPE_SECRET_KEY) return json({ error: "not_configured" }, 503);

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
  const lang = body.lang === "ua" ? "ua" : "en";

  const tour = BOOKING.tours[tourId];
  if (!tour) return json({ error: "bad_tour" }, 400);
  const price = tour.prices[city];
  if (!price) return json({ error: "bad_city" }, 400);
  if (!tourDates(tourId).includes(date)) return json({ error: "bad_date" }, 400);
  if (!(guests >= 1 && guests <= BOOKING.vanSeats)) return json({ error: "bad_guests" }, 400);

  try {
    const left = seatsLeft(await seatsTaken({ fresh: true }), date, tourId);
    if (guests > left) return json({ error: "sold_out", left }, 409);

    const meta = { mat_booking: "1", tour: tourId, date, city, guests: String(guests), lang };
    const summary = `${tour.name} · ${date} · ${city} pickup · ${guests} ${guests === 1 ? "guest" : "guests"}`;
    const back = `${site}/book.html?tour=${encodeURIComponent(tourId)}&city=${encodeURIComponent(city)}&date=${date}&guests=${guests}`;
    const params = {
      mode: "payment",
      locale: "auto",
      allow_promotion_codes: "true",
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${site}/booking-success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: back + "&canceled=1",
      line_items: {
        0: {
          quantity: guests,
          price_data: {
            currency: "cad",
            unit_amount: price * 100,
            product_data: {
              name: `${tour.name} — ${niceDate(date)}`,
              description: `Small group day tour · Pickup: ${city} · ${tour.parkPass ? "National park pass included" : "National park pass not included"}`,
            },
          },
        },
      },
      phone_number_collection: { enabled: "true" },
      custom_fields: {
        0: { key: "leadname", label: { type: "custom", custom: "Lead guest full name" }, type: "text" },
        1: { key: "pickup", label: { type: "custom", custom: "Hotel or pickup address (optional)" }, type: "text", optional: "true" },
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
