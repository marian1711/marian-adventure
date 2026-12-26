// Online booking: tours, dates and free seats for the booking calendar.
// Runs as a Netlify Function at /api/booking/availability
// Needs STRIPE_SECRET_KEY in Netlify to count paid bookings.

import { BOOKING, publicConfig, seatsTaken, seatsLeft, stripeSetup, json } from "../lib/booking.mjs";

export default async () => {
  const cfg = publicConfig();
  let taken = {};
  const setup = stripeSetup();
  let payments = setup.secretKey === "test" || setup.secretKey === "live";
  if (payments) {
    try {
      taken = await seatsTaken();
    } catch (e) {
      console.error("availability error:", e.code, e.message);
      return json({ error: "unavailable" }, 503);
    }
  } else {
    taken = await seatsTakenManualOnly();
  }
  const left = {};
  for (const [id, t] of Object.entries(cfg.tours)) {
    left[id] = {};
    for (const d of t.dates) left[id][d] = seatsLeft(taken, d, id);
  }
  return json({ payments, setup, ...cfg, left }, 200, { "cache-control": "public, max-age=15" });
};

async function seatsTakenManualOnly() {
  const taken = {};
  for (const [date, byTour] of Object.entries(BOOKING.manualBookings || {})) {
    taken[date] = {};
    for (const [tour, n] of Object.entries(byTour || {})) taken[date][tour] = Number(n) || 0;
  }
  return taken;
}

export const config = { path: "/api/booking/availability" };
