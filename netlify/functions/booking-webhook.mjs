// Online booking: Stripe tells this function when a customer has paid.
// It then sends the booking to Marian by email through the Netlify form
// "paid-booking" (set the email address in Netlify: Forms > Form notifications).
// Runs as a Netlify Function at /api/booking/webhook
// Needs STRIPE_WEBHOOK_SECRET (whsec_...) in Netlify.

import { createHmac, timingSafeEqual } from "node:crypto";
import { BOOKING, stripe, webhookSecret, pickupPoint, json } from "../lib/booking.mjs";

function validSignature(raw, header, secret) {
  if (!header || !secret) return false;
  let t = null;
  const sigs = [];
  for (const p of header.split(",")) {
    const [k, v] = p.split("=");
    if (k === "t") t = v;
    if (k === "v1" && v) sigs.push(v);
  }
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  const exp = Buffer.from(expected, "utf8");
  return sigs.some((s) => {
    const got = Buffer.from(s, "utf8");
    return got.length === exp.length && timingSafeEqual(got, exp);
  });
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("stripe-signature"), webhookSecret())) {
    return json({ error: "bad_signature" }, 400);
  }
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "bad_request" }, 400); }

  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return json({ received: true });
  }
  const s = event.data && event.data.object;
  const m = (s && s.metadata) || {};
  if (!s || m.mat_booking !== "1" || s.payment_status !== "paid") return json({ received: true });

  // Stripe can send the same event more than once. The payment is marked
  // "notified" after the email goes out, so a repeat sends no second email.
  const piId = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent && s.payment_intent.id);
  if (piId) {
    try {
      const pi = await stripe("GET", "/payment_intents/" + piId);
      if (pi.metadata && pi.metadata.mat_notified === "1") return json({ received: true });
    } catch (e) {
      console.error("webhook lookup error:", e.message); // carry on: a second email is better than none
    }
  }

  const field = (key) => {
    const f = (s.custom_fields || []).find((x) => x.key === key);
    return (f && f.text && f.text.value) || "";
  };
  const c = s.customer_details || {};
  const tour = BOOKING.tours[m.tour];
  const form = {
    "form-name": "paid-booking",
    tour: tour ? tour.name : m.tour,
    date: m.date,
    pickup_city: m.city,
    guests: m.guests,
    children_under_14: m.children || "0",
    photo_consent: m.photos === "yes" ? "yes, photos may be used on the website and social media" : "no",
    pickup_point: (() => { const p = pickupPoint(m.city, m.point); return p ? `${p.name}${p.time ? " " + p.time : ""}` : ""; })(),
    paid: `${((s.amount_total || 0) / 100).toFixed(2)} ${(s.currency || "cad").toUpperCase()}`,
    lead_guest: field("leadname") || c.name || "",
    email: c.email || "",
    phone: c.phone || "",
    site_language: m.lang || "",
    stripe_payment: s.payment_intent || s.id,
    test_mode: s.livemode ? "no" : "yes (Stripe test payment)",
  };

  const site = process.env.URL;
  try {
    const res = await fetch(site + "/booking-success.html", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form).toString(),
    });
    if (!res.ok) throw new Error("form status " + res.status);
  } catch (e) {
    console.error("webhook email error:", e.message);
    return json({ error: "retry" }, 500); // Stripe will try again later
  }
  if (piId) {
    try {
      await stripe("POST", "/payment_intents/" + piId, { metadata: { mat_notified: "1" } });
    } catch (e) {
      console.error("webhook mark error:", e.message);
    }
  }
  return json({ received: true });
};

export const config = { path: "/api/booking/webhook" };
