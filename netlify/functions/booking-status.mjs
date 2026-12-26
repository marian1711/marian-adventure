// Online booking: tells the thank-you page whether a Stripe payment went through.
// Runs as a Netlify Function at /api/booking/status?session_id=cs_...

import { BOOKING, stripe, stripeKey, pickupPoint, json } from "../lib/booking.mjs";

export default async (req) => {
  const id = new URL(req.url).searchParams.get("session_id") || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json({ error: "bad_request" }, 400);
  if (!stripeKey()) return json({ error: "not_configured" }, 503);
  try {
    const s = await stripe("GET", "/checkout/sessions/" + id);
    const m = s.metadata || {};
    if (m.mat_booking !== "1") return json({ error: "not_found" }, 404);
    const tour = BOOKING.tours[m.tour];
    return json({
      paid: s.payment_status === "paid",
      tour: tour ? tour.name : m.tour,
      tourId: m.tour,
      date: m.date,
      city: m.city,
      guests: Number(m.guests),
      children: Number(m.children || 0),
      point: (() => { const p = pickupPoint(m.city, m.point); return p ? { name: p.name, time: p.time, map: p.map } : null; })(),
      amount: (s.amount_total || 0) / 100,
      currency: (s.currency || "cad").toUpperCase(),
    });
  } catch (e) {
    console.error("status error:", e.code, e.message);
    return json({ error: "unavailable" }, 502);
  }
};

export const config = { path: "/api/booking/status" };
