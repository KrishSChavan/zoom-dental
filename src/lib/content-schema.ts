import { z } from "zod";

// Everything the owner can edit under Admin > Site content. Safe to import on the client.
const line = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const required = (max: number) => line(max).min(1, "This cannot be empty.");

export const contentSchemas = {
  announcement: z.object({ on: z.boolean(), text: line(120) }),
  hero: z.object({ heading: required(80), body: line(240), productId: z.number().int().nullable() }),
  featured: z.object({ heading: required(60), productIds: z.array(z.number().int()).max(12, "Choose up to 12.") }),
  contact: z.object({
    phone: required(30), email: z.string().trim().email("Enter a valid email."),
    address1: required(80), address2: line(80), city: required(60), state: required(20), zip: required(10),
    hours: required(80),
  }),
  pickup: z.object({ heading: required(60), body: required(240) }),
  demoSettings: z.object({
    slotMinutes: z.number().int().min(30, "Use at least 30 minutes.").max(480, "Use 8 hours or less."),
    noticeHours: z.number().int().min(0).max(336, "Use 14 days or less."),
    daysAhead: z.number().int().min(7, "Use at least 7 days.").max(120, "Use 120 days or less."),
  }),
};

export type ContentKey = keyof typeof contentSchemas;
export type Content = { [K in ContentKey]: z.infer<(typeof contentSchemas)[K]> };

export const contentDefaults: Content = {
  announcement: { on: true, text: "Free pickup at our Miami warehouse on every order." },
  hero: {
    heading: "Mills, scanners and printers, shown in your office",
    body: "We bring the machine to you, run it on your kind of case, and answer questions on the spot.",
    productId: null,
  },
  featured: { heading: "See one in person", productIds: [] },
  contact: {
    phone: "(305) 555-0100", email: "hello@example.com", address1: "100 Example Street", address2: "Suite 100",
    city: "Miami", state: "FL", zip: "33172", hours: "Monday to Friday, 9:00 AM to 5:00 PM",
  },
  pickup: {
    heading: "Close by? Pick it up free",
    body: "Choose Miami pickup in your cart and collect your order during business hours. Everything else ships.",
  },
  demoSettings: { slotMinutes: 90, noticeHours: 24, daysAhead: 45 },
};
