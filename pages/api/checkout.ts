// pages/api/checkout.ts
import type { NextApiRequest, NextApiResponse } from "next";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2025-11-17.clover" });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { uid } = req.body;
    if (!uid) return res.status(400).json({ error: "Missing UID" });

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: process.env.STRIPE_PRICE_ID!, // monthly unlimited itineraries
          quantity: 1,
        },
      ],
      success_url: `${process.env.NEXT_PUBLIC_URL}?success=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_URL}?canceled=true`,
      metadata: { uid },
    });

    res.status(200).json({ url: session.url });
  } catch (e) {
    console.error("Stripe Session Error:", e);
    res.status(500).json({ error: "Stripe error" });
  }
}
