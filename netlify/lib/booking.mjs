// =====================================================================
// ONLINE BOOKING SETTINGS (marianadventuretours.com/book.html)
// This one file controls tours, prices, days, season, seats and blocked
// dates for online booking with card payment through Stripe.
// Change the values below, upload the file, and the booking page follows.
// Dates are written as "YYYY-MM-DD". Prices are CAD per person.
// =====================================================================

export const BOOKING = {
  // Seats in the van for one departure
  vanSeats: 14,

  // true = one van per day: once someone books one tour on a day,
  // the other tours on that day close (for example Banff and Jasper on Sundays).
  oneVanPerDay: true,

  // How many days ahead people must book (1 = until the day before)
  minDaysAhead: 1,

  // Online booking season for group tours
  seasonStart: "2027-06-01", // Moraine Lake Road reopens June 1, 2027
  seasonEnd: "2027-10-11", // Parks Canada: Moraine Lake Road closes Oct 11, 2027 (weather permitting)

  // Group tours. weekdays: 0 = Sunday, 1 = Monday ... 6 = Saturday.
  // extraDates: single extra departure dates. closedDates: days this tour does not run.
  tours: {
    banff: {
      name: "Moraine Lake & Lake Louise Day Tour",
      weekdays: [0, 1, 2, 3, 4, 5, 6], // every day
      prices: { Calgary: 159, Canmore: 149, Banff: 129 },
      parkPass: true,
      extraDates: [],
      closedDates: [],
    },
    // To sell another tour online later, add it here the same way, for example:
    // jasper: { name: "Jasper Wilderness", weekdays: [0], prices: { "Red Deer": 179 }, parkPass: false, extraDates: [], closedDates: [] },
  },

  // Days with no group tours at all (holidays, private tour booked, van service)
  closedDates: [],

  // Seats sold outside the website (WhatsApp, phone, partners), so the
  // calendar shows the right number of free seats. Example:
  // "2027-07-03": { banff: 4 },
  manualBookings: {},

  // Children under this age get a discount (age is checked at pickup)
  childUnderAge: 14,
  childDiscountPercent: 10,

  // Pickup and drop-off points for each pickup city (same place both ways).
  // time: pickup time as "HH:MM"; leave "" and the page says the time comes by email.
  // map: Google Maps link for the point.
  pickupPoints: {
    Calgary: [
      { id: "fourpoints", name: "Four Points by Sheraton Calgary Airport", time: "06:00",
        map: "https://www.google.com/maps/search/?api=1&query=Four%20Points%20by%20Sheraton%20Calgary%20Airport&query_place_id=ChIJFThUvdlkcVMRUGDP9TFfwEs" },
      { id: "ramada", name: "Ramada Plaza by Wyndham Calgary Downtown", time: "06:15",
        map: "https://www.google.com/maps/search/?api=1&query=Ramada%20Plaza%20by%20Wyndham%20Calgary%20Downtown&query_place_id=ChIJVyXskeNvcVMREQQ7YFx1qlQ" },
    ],
    Canmore: [
      { id: "canmore-vic", name: "Canmore Visitor Information Centre", time: "07:20",
        map: "https://www.google.com/maps/search/?api=1&query=Travel%20Alberta%20Canmore%20Visitor%20Information%20Centre%2C%20Canmore%2C%20AB" },
    ],
    Banff: [
      { id: "banff-station", name: "Banff Train Station", time: "07:50",
        map: "https://www.google.com/maps/search/?api=1&query=Banff%20Train%20Station&query_place_id=ChIJd53XrlrLcFMR8BwOrIRU1jM" },
    ],
  },

  // Short text shown on the Stripe payment page above the Pay button
  // (for example your cancellation rule). Leave empty to show nothing.
  paymentNote: "Free cancellation up to 72 hours (3 days) before the tour (full refund). Later cancellations and no-shows are not refunded. If we cancel because of weather or a road closure, you get a full refund or a new date. Children under 14 get 10% off; we check their age at pickup. Children under 12 must have their own car seat or booster; we do not provide them. Without one, we may refuse the tour with no refund. Full terms: marianadventuretours.com/terms.html",
};

// ---------------------------------------------------------------------
// Code below this line normally does not need changes.
// ---------------------------------------------------------------------

import { randomUUID } from "node:crypto";

export const TIME_ZONE = "America/Edmonton";
const STRIPE_API = "https://api.stripe.com/v1";
const STRIPE_VERSION = "2024-06-20";

// Stripe keys from Netlify (extra spaces from copy-paste are removed)
export function stripeKey() {
  return (process.env.STRIPE_SECRET_KEY || "").trim();
}
export function webhookSecret() {
  return (process.env.STRIPE_WEBHOOK_SECRET || "").trim();
}

// Safe summary for checking the setup: never shows the keys themselves
export function stripeSetup() {
  const k = stripeKey();
  const w = webhookSecret();
  return {
    secretKey: k ? (k.startsWith("sk_test_") || k.startsWith("rk_test_") ? "test" : k.startsWith("sk_live_") || k.startsWith("rk_live_") ? "live" : "wrong_format") : "missing",
    webhookSecret: w ? (w.startsWith("whsec_") ? "ok" : "wrong_format") : "missing",
  };
}

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

// Today's date in Alberta as YYYY-MM-DD
export function todayInAlberta(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function addDays(iso, n) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekday(iso) {
  return new Date(iso + "T12:00:00Z").getUTCDay();
}

export function isIsoDate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + "T12:00:00Z")) &&
    new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;
}

// All departure dates of a tour that can still be booked
export function tourDates(tourId, cfg = BOOKING, now = new Date()) {
  const t = cfg.tours[tourId];
  if (!t) return [];
  const first = addDays(todayInAlberta(now), cfg.minDaysAhead);
  const start = cfg.seasonStart > first ? cfg.seasonStart : first;
  const closed = new Set([...(cfg.closedDates || []), ...(t.closedDates || [])]);
  const out = new Set();
  for (let d = start; d <= cfg.seasonEnd; d = addDays(d, 1)) {
    if (t.weekdays.includes(weekday(d)) && !closed.has(d)) out.add(d);
  }
  for (const d of t.extraDates || []) {
    if (isIsoDate(d) && d >= first && !closed.has(d)) out.add(d);
  }
  return [...out].sort();
}

// What the booking page needs to know (no secrets here)
export function publicConfig(cfg = BOOKING) {
  const tours = {};
  for (const [id, t] of Object.entries(cfg.tours)) {
    tours[id] = { name: t.name, prices: t.prices, parkPass: t.parkPass, dates: tourDates(id, cfg) };
  }
  return {
    vanSeats: cfg.vanSeats, oneVanPerDay: cfg.oneVanPerDay, seasonStart: cfg.seasonStart, seasonEnd: cfg.seasonEnd, tours,
    pickupPoints: cfg.pickupPoints || {}, childUnderAge: cfg.childUnderAge, childDiscountPercent: cfg.childDiscountPercent || 0,
  };
}

// Price in cents for one child seat (adult price minus the child discount)
export function childCents(price, cfg = BOOKING) {
  return Math.round(price * 100 * (100 - (cfg.childDiscountPercent || 0)) / 100);
}

// The pickup point with this id in this city, or the first one there
export function pickupPoint(city, id, cfg = BOOKING) {
  const list = (cfg.pickupPoints || {})[city] || [];
  return list.find((p) => p.id === id) || null;
}

// ── Stripe REST helpers (no extra packages needed) ──
function formEncode(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") formEncode(v, key, out);
    else out.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(v)));
  }
  return out.join("&");
}

// POST requests carry an idempotency key, so a retry after a network error
// never creates a second Checkout page or a second change in Stripe.
export async function stripe(method, path, params) {
  const key = stripeKey();
  if (!key) {
    const e = new Error("STRIPE_SECRET_KEY is not set");
    e.code = "not_configured";
    throw e;
  }
  let url = STRIPE_API + path;
  const init = {
    method,
    headers: { authorization: "Bearer " + key, "stripe-version": STRIPE_VERSION },
  };
  if (params && method === "GET") url += (url.includes("?") ? "&" : "?") + formEncode(params);
  else if (params) {
    init.headers["content-type"] = "application/x-www-form-urlencoded";
    init.body = formEncode(params);
  }
  if (method !== "GET") init.headers["idempotency-key"] = randomUUID();
  let res;
  try {
    res = await fetch(url, init);
    if (res.status >= 500 || res.status === 429) throw new Error("retry");
  } catch {
    await new Promise((r) => setTimeout(r, 800));
    res = await fetch(url, init); // same idempotency key: Stripe returns the first result
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error((data.error && data.error.message) || "Stripe error " + res.status);
    e.code = "stripe_" + res.status;
    throw e;
  }
  return data;
}

// ── Seats taken: paid bookings in Stripe + open checkouts + manual bookings ──
// Returns { "2027-07-03": { banff: 5 }, ... }
let cache = { at: 0, data: null };

export async function seatsTaken({ fresh = false } = {}) {
  if (!fresh && cache.data && Date.now() - cache.at < 20000) return cache.data;
  const taken = {};
  const add = (date, tour, n) => {
    if (!isIsoDate(date) || !tour || !(n > 0)) return;
    taken[date] = taken[date] || {};
    taken[date][tour] = (taken[date][tour] || 0) + n;
  };
  for (const [date, byTour] of Object.entries(BOOKING.manualBookings || {})) {
    for (const [tour, n] of Object.entries(byTour || {})) add(date, tour, Number(n));
  }

  const counted = new Set(); // payment intent ids already counted

  // Paid bookings (Stripe search; refunded ones free their seats)
  let page;
  for (let i = 0; i < 20; i++) {
    const r = await stripe("GET", "/payment_intents/search", {
      query: "status:'succeeded' AND metadata['mat_booking']:'1'",
      limit: 100,
      "expand[]": "data.latest_charge",
      ...(page ? { page } : {}),
    });
    for (const pi of r.data || []) {
      counted.add(pi.id);
      const ch = pi.latest_charge;
      if (ch && typeof ch === "object" && ch.refunded) continue;
      const m = pi.metadata || {};
      add(m.date, m.tour, Number(m.guests));
    }
    if (!r.has_more || !r.next_page) break;
    page = r.next_page;
  }

  // Checkouts from the last 2 hours: open ones hold seats while the customer pays;
  // complete ones cover the minute or so before Stripe search shows a new payment.
  const since = Math.floor(Date.now() / 1000) - 2 * 3600;
  for (const status of ["open", "complete"]) {
    const r = await stripe("GET", "/checkout/sessions", { status, limit: 100, "created[gte]": since });
    for (const s of r.data || []) {
      const m = s.metadata || {};
      if (m.mat_booking !== "1") continue;
      if (status === "complete") {
        if (s.payment_status !== "paid" || counted.has(s.payment_intent)) continue;
        counted.add(s.payment_intent);
      }
      add(m.date, m.tour, Number(m.guests));
    }
  }

  cache = { at: Date.now(), data: taken };
  return taken;
}

// Free seats for one tour on one date
export function seatsLeft(taken, date, tourId, cfg = BOOKING) {
  const day = taken[date] || {};
  let used = 0;
  for (const [tour, n] of Object.entries(day)) {
    if (tour === tourId || cfg.oneVanPerDay) used += n;
  }
  if (cfg.oneVanPerDay && Object.entries(day).some(([tour, n]) => tour !== tourId && n > 0)) return 0;
  return Math.max(0, cfg.vanSeats - used);
}
