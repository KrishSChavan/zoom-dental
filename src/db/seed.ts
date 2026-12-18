import { randomBytes } from "node:crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { hashPassword } from "../lib/password";
import { addDays, miamiDay, miamiToDate, weekdayOf } from "../lib/time";
import * as s from "./schema";

/**
 * Sample data so every screen has something in it, for local use only. All names, prices, people and
 * orders are invented. The real catalog is imported in a later phase.
 */
type Db = NodePgDatabase<typeof s>;

/** What every site needs, including a live one: the owner's login and the categories. */
export async function seedBasics(db: Db, admin: { email: string; password: string }) {
  return db.transaction(async (tx) => {
    await tx.insert(s.adminUsers).values({
      email: admin.email.trim().toLowerCase(), name: "Owner", passwordHash: await hashPassword(admin.password),
    });
    return tx.insert(s.categories).values([
      { slug: "scanners", name: "Scanners", type: "equipment" as const, sort: 1, blurb: "Intraoral and desktop scanners for chairside and lab impressions." },
      { slug: "mills", name: "Mills", type: "equipment" as const, sort: 2, blurb: "Wet, dry and combined milling for zirconia, glass ceramic and titanium." },
      { slug: "3d-printers", name: "3D printers", type: "equipment" as const, sort: 3, blurb: "Resin printers for models, guides, splints and temporaries." },
      { slug: "furnaces", name: "Furnaces", type: "equipment" as const, sort: 4, blurb: "Sintering, pressing and glazing furnaces." },
      { slug: "zirconia", name: "Zirconia", type: "consumable" as const, sort: 1, blurb: "Discs by shade and height." },
      { slug: "glass-ceramic", name: "Glass ceramic", type: "consumable" as const, sort: 2, blurb: "Blocks and ingots for milling and pressing." },
      { slug: "resins", name: "Resins", type: "consumable" as const, sort: 3, blurb: "Printing resins by application." },
      { slug: "burs", name: "Burs and tools", type: "consumable" as const, sort: 4, blurb: "Milling burs and replacement parts." },
      { slug: "finishing", name: "Finishing", type: "consumable" as const, sort: 5, blurb: "Stain, glaze and polish." },
    ]).returning();
  });
}

/** The local database: login, categories, sample products and sample activity. */
export async function seed(db: Db, admin: { email: string; password: string }) {
  await seedBasics(db, admin);
  await seedSamples(db, { activity: true });
}

/**
 * Sample products, home page text and demo hours, into a database that already has its categories.
 * `activity` also adds invented demo requests, customers, orders and carts, which only suit local use.
 */
export async function seedSamples(db: Db, { activity }: { activity: boolean }) {
  const cats = await db.select().from(s.categories);
  await db.transaction(async (tx) => {
    const cat = (slug: string) => cats.find((c) => c.slug === slug)!;

    const brandRows = await tx.insert(s.brands).values([
      { slug: "halden", name: "Halden" }, { slug: "northline", name: "Northline" }, { slug: "corvane", name: "Corvane" },
    ]).returning();
    const brand = (slug: string) => brandRows.find((b) => b.slug === slug)!.id;

    type V = { sku: string; options?: Record<string, string>; price: number; stock: number; low?: number; lb?: number; size?: [number, number, number] };
    const add = async (
      category: string, brandSlug: string, art: string,
      p: { slug: string; name: string; tagline: string; description: string; highlights?: string[]; specs?: [string, string][]; optionNames?: string[]; showPrice?: boolean; buyOnline?: boolean },
      vs: V[],
    ) => {
      const c = cat(category);
      const [row] = await tx.insert(s.products).values({
        ...p, type: c.type, categoryId: c.id, brandId: brand(brandSlug), art, sort: ++order,
        specs: (p.specs ?? []).map(([label, value]) => ({ label, value })),
      }).returning();
      const made = await tx.insert(s.variants).values(vs.map((v, i) => ({
        productId: row.id, sku: v.sku, options: v.options ?? {}, priceCents: v.price * 100, stock: v.stock,
        lowStockAt: v.low ?? (c.type === "equipment" ? 0 : 5), sort: i,
        weightLb: v.lb ?? null, lengthIn: v.size?.[0] ?? null, widthIn: v.size?.[1] ?? null, heightIn: v.size?.[2] ?? null,
      }))).returning();
      const stocked = made.filter((v) => v.stock > 0);
      if (stocked.length) await tx.insert(s.inventoryMovements).values(stocked.map((v) => ({
        variantId: v.id, delta: v.stock, stockAfter: v.stock, reason: "initial" as const, note: "Opening count",
      })));
      return { ...row, variants: made };
    };
    let order = 0;

    const s1 = await add("scanners", "halden", "wand", {
      slug: "halden-s1-intraoral", name: "Halden S1", tagline: "Wireless intraoral scanner",
      description: "A lightweight handpiece for full-arch digital impressions. Files export in open formats, so you can send them to the lab you already use.",
      highlights: ["Scans a full arch in one pass", "Swappable batteries, no base station to carry", "Heated tip to prevent fogging", "Open file export"],
      specs: [["Connection", "Wireless or USB-C"], ["Handpiece weight", "245 g"], ["Tip", "Autoclavable"], ["Export", "STL, PLY, OBJ"]],
    }, [{ sku: "EQ-S1", price: 18500, stock: 2 }]);
    const d3 = await add("scanners", "halden", "desktop-scanner", {
      slug: "halden-d3-desktop", name: "Halden D3", tagline: "Desktop lab scanner",
      description: "A benchtop scanner for models, dies and impressions. Place the model, press once, and move on to the next case.",
      highlights: ["Scans full models without repositioning", "Two cameras for deep undercuts", "Color texture for margin marks"],
      specs: [["Work area", "100 x 75 x 60 mm"], ["Connection", "USB 3.0"], ["Footprint", "16 x 14 in"], ["Export", "STL, PLY"]], showPrice: true,
    }, [{ sku: "EQ-D3", price: 12900, stock: 1 }]);
    const m4 = await add("mills", "corvane", "mill", {
      slug: "corvane-m4-chairside", name: "Corvane M4", tagline: "Four-axis chairside mill",
      description: "Grinds and mills single-unit blocks beside the operatory. Built-in water supply and no outside compressed air.",
      highlights: ["No outside air line needed", "Automatic calibration and cleaning", "Runs without a separate PC", "Mills prefabricated abutments"],
      specs: [["Axes", "4"], ["Mode", "Wet"], ["Material", "Blocks and abutments"], ["Tool changer", "6 positions"], ["Power", "120 V"]],
    }, [{ sku: "EQ-M4", price: 32000, stock: 1 }]);
    const m5 = await add("mills", "corvane", "mill-large", {
      slug: "corvane-m5-loader", name: "Corvane M5 Loader", tagline: "Five-axis lab mill with disc loader",
      description: "Holds twelve discs and changes them itself, so a lab can load it in the evening and finish cases in the morning.",
      highlights: ["Twelve-disc automatic loader", "Switches between wet and dry", "Rigid cast body for long runs", "Tool wear tracking"],
      specs: [["Axes", "5"], ["Mode", "Wet and dry"], ["Material", "98 mm discs, blocks"], ["Tool changer", "18 positions"], ["Power", "208-240 V"]],
    }, [{ sku: "EQ-M5", price: 78000, stock: 0 }]);
    const p2 = await add("3d-printers", "northline", "printer", {
      slug: "northline-p2", name: "Northline P2", tagline: "Resin printer for daily production",
      description: "Prints models, guides and splints with preset profiles, so anyone on the team can start a job.",
      highlights: ["Preset profiles for each resin", "Heated vat for consistent results", "Tool-free platform release"],
      specs: [["Build area", "192 x 120 x 180 mm"], ["Layer height", "50 or 100 microns"], ["Light source", "385 nm"], ["Connection", "Wi-Fi, Ethernet, USB"]],
      showPrice: true, buyOnline: true,
    }, [{ sku: "EQ-P2", price: 7400, stock: 3, lb: 62, size: [24, 22, 30] }]);
    await add("3d-printers", "northline", "cure-unit", {
      slug: "northline-c1-cure", name: "Northline C1", tagline: "Wash and cure unit",
      description: "Cleans and cures printed parts in one enclosure, with a preset for each supported resin.",
      highlights: ["Washes and cures in one unit", "Turntable for even light", "Presets match the P2 printer"],
      specs: [["Chamber", "200 x 200 x 150 mm"], ["Wavelength", "365 and 405 nm"], ["Power", "120 V"]], showPrice: true,
    }, [{ sku: "EQ-C1", price: 2500, stock: 4 }]);
    const f1 = await add("furnaces", "northline", "furnace", {
      slug: "northline-f1-sinter", name: "Northline F1", tagline: "Zirconia sintering furnace",
      description: "Sinters full-contour zirconia on regular and speed cycles, with room for a full day of units.",
      highlights: ["Speed cycle for single units", "Stores twenty custom programs", "Bottom-loading tray"],
      specs: [["Maximum temperature", "1,600 C"], ["Capacity", "Up to 60 units"], ["Power", "208-240 V"]],
    }, [{ sku: "EQ-F1", price: 11500, stock: 1 }]);
    await add("furnaces", "corvane", "furnace-press", {
      slug: "corvane-f3-press", name: "Corvane F3", tagline: "Press and glaze furnace",
      description: "One furnace for pressing ingots and firing stain and glaze.",
      highlights: ["Presses and glazes", "Guided touchscreen programs", "Quick cooling between cycles"],
      specs: [["Maximum temperature", "1,200 C"], ["Muffle sizes", "100 and 200 g"], ["Power", "120 V"]], showPrice: true,
    }, [{ sku: "EQ-F3", price: 8900, stock: 2 }]);

    const shades = ["A1", "A2", "A3", "A3.5", "B1", "B2", "C1", "D2"];
    const heights = [12, 14, 16, 18, 20, 25];
    const disc = await add("zirconia", "corvane", "disc", {
      slug: "multilayer-zirconia-disc", name: "Multilayer zirconia disc", tagline: "98 mm, pre-shaded",
      description: "Pre-shaded disc with a natural gradient from neck to edge. Fits open 98 mm holders.",
      specs: [["Diameter", "98 mm"], ["Type", "Multilayer"], ["Sinter", "Regular or speed cycle"]], optionNames: ["Shade", "Height"],
    }, shades.flatMap((sh, i) => heights.map((h, j) => ({
      sku: `ZR-ML-${sh.replace(".", "")}-${h}`, options: { Shade: sh, Height: `${h} mm` }, price: [70, 75, 82, 90, 100, 120][j],
      stock: (i * 7 + j * 5) % 19, lb: 0.6 + j * 0.12, size: [4.5, 4.5, 1 + j * 0.15] as [number, number, number],
    }))));
    await add("zirconia", "corvane", "disc-white", {
      slug: "white-zirconia-disc", name: "White zirconia disc", tagline: "98 mm, unshaded",
      description: "High-translucency white disc for labs that shade by hand.", specs: [["Diameter", "98 mm"], ["Type", "Unshaded"]], optionNames: ["Height"],
    }, heights.map((h, j) => ({ sku: `ZR-W-${h}`, options: { Height: `${h} mm` }, price: 50 + j * 10, stock: [14, 22, 9, 3, 0, 6][j], lb: 0.6 + j * 0.12, size: [4.5, 4.5, 1.2] as [number, number, number] })));
    const block = await add("glass-ceramic", "halden", "block", {
      slug: "milling-block-c14", name: "Glass ceramic block C14", tagline: "Box of 5",
      description: "Milling blocks for crowns, inlays and veneers.", specs: [["Size", "C14"], ["Pack", "5 blocks"]], optionNames: ["Translucency", "Shade"],
    }, ["High", "Low"].flatMap((t, i) => ["A1", "A2", "A3", "B1"].map((sh, j) => ({ sku: `GC-C14-${t[0]}T-${sh}`, options: { Translucency: t, Shade: sh }, price: 102, stock: 4 + ((i * 3 + j * 5) % 11), lb: 0.2, size: [4, 3, 1] as [number, number, number] }))));
    await add("glass-ceramic", "halden", "ingot", {
      slug: "press-ingots", name: "Press ingots", tagline: "Box of 5", description: "Ingots for pressed crowns and veneers.", specs: [["Pack", "5 ingots"]], optionNames: ["Shade"],
    }, ["A1", "A2", "B1"].map((sh, j) => ({ sku: `GC-P-${sh}`, options: { Shade: sh }, price: 85, stock: [12, 7, 2][j], lb: 0.2, size: [4, 3, 1] as [number, number, number] })));
    const resin = await add("resins", "northline", "bottle", {
      slug: "model-resin", name: "Model resin", tagline: "1 kg bottle", description: "Matte resin for accurate models and dies.", specs: [["Volume", "1 kg"], ["Wavelength", "385 to 405 nm"]], optionNames: ["Color"],
    }, ["Sand", "Grey"].map((c, j) => ({ sku: `RS-M-${c.toUpperCase()}`, options: { Color: c }, price: 120, stock: [18, 4][j], lb: 2.6, size: [4, 4, 9] as [number, number, number] })));
    await add("resins", "northline", "bottle", {
      slug: "surgical-guide-resin", name: "Surgical guide resin", tagline: "1 kg bottle", description: "Clear, rigid resin for surgical guides.", specs: [["Volume", "1 kg"]],
    }, [{ sku: "RS-G", price: 240, stock: 8, lb: 2.6, size: [4, 4, 9] }]);
    await add("resins", "northline", "bottle", {
      slug: "splint-resin", name: "Splint resin", tagline: "1 kg bottle", description: "Slightly flexible resin for night guards and splints.", specs: [["Volume", "1 kg"]],
    }, [{ sku: "RS-S", price: 260, stock: 0, lb: 2.6, size: [4, 4, 9] }]);
    const bur = await add("burs", "corvane", "bur", {
      slug: "zirconia-milling-bur", name: "Zirconia milling bur", tagline: "Diamond coated", description: "For dry milling zirconia discs. Fits 4 mm collets.", specs: [["Shank", "4 mm"], ["Coating", "Diamond"]], optionNames: ["Tip"],
    }, ["2.5 mm", "1.0 mm", "0.6 mm"].map((t, j) => ({ sku: `BR-Z-${t.replace(/\D/g, "")}`, options: { Tip: t }, price: [78, 82, 88][j], stock: [26, 11, 3][j], lb: 0.1, size: [4, 3, 1] as [number, number, number] })));
    await add("burs", "corvane", "bur", {
      slug: "wet-grinding-bur", name: "Wet grinding bur", tagline: "For glass ceramic", description: "Diamond grinding bur for wet milling blocks.", specs: [["Shank", "3 mm"]],
    }, [{ sku: "BR-W", price: 64, stock: 15, lb: 0.1, size: [4, 3, 1] }]);
    await add("finishing", "halden", "jar", {
      slug: "polishing-paste", name: "Polishing paste", tagline: "10 g jar", description: "Diamond paste for zirconia, glass ceramic and composite.", specs: [["Size", "10 g"]],
    }, [{ sku: "FN-P", price: 54, stock: 31, lb: 0.1, size: [3, 3, 2] }]);
    await add("finishing", "halden", "jar", {
      slug: "stain-glaze-kit", name: "Stain and glaze kit", tagline: "12 shades", description: "Pastes for characterizing and glazing zirconia and glass ceramic.", specs: [["Contents", "12 pastes, 2 brushes"]],
    }, [{ sku: "FN-K", price: 195, stock: 5, lb: 1.1, size: [9, 6, 2] }]);

    await tx.insert(s.siteContent).values([
      { key: "hero", value: { heading: "Mills, scanners and printers, shown in your office", body: "We bring the machine to you, run it on your kind of case, and answer questions on the spot.", productId: m4.id } },
      { key: "featured", value: { heading: "See one in person", productIds: [m4, s1, p2, f1, d3, m5].map((p) => p.id) } },
    ]).onConflictDoNothing();

    // Demos: weekdays, 9:00 to 12:00 and 1:00 to 5:30.
    await tx.insert(s.demoAvailability).values([1, 2, 3, 4, 5].flatMap((weekday) => [
      { weekday, startMinute: 540, endMinute: 720 }, { weekday, startMinute: 780, endMinute: 1050 },
    ]));
    if (!activity) return;
    const workdays: string[] = [];
    for (let d = addDays(miamiDay(new Date()), 2); workdays.length < 6; d = addDays(d, 1)) if (![0, 6].includes(weekdayOf(d))) workdays.push(d);
    const demo = async (day: string, minute: number, status: "requested" | "confirmed", productIds: number[], who: { name: string; practice: string; email: string; phone: string }, customerNote = "") => {
      const startsAt = miamiToDate(day, minute);
      const [b] = await tx.insert(s.demoBookings).values({
        publicId: randomBytes(16).toString("base64url"), status, startsAt, endsAt: new Date(startsAt.getTime() + 90 * 60_000), ...who, customerNote,
        address: { line1: "200 Sample Avenue", city: "Miami", state: "FL", zip: "33130" },
      }).returning();
      await tx.insert(s.demoBookingProducts).values(productIds.map((productId) => ({ bookingId: b.id, productId })));
    };
    await demo(workdays[0], 540, "confirmed", [m4.id], { name: "Sample Customer A", practice: "Bayside Dental (sample)", email: "a@example.com", phone: "(305) 555-0111" });
    await demo(workdays[1], 780, "requested", [s1.id, p2.id], { name: "Sample Customer B", practice: "Coral Lab (sample)", email: "b@example.com", phone: "(305) 555-0122" }, "We use a competitor's scanner today and want to compare.");
    await demo(workdays[4], 630, "requested", [f1.id], { name: "Sample Customer C", practice: "Grove Smiles (sample)", email: "c@example.com", phone: "(305) 555-0133" });

    const people = await tx.insert(s.customers).values(["A", "B", "C", "D"].map((l, i) => ({
      email: `${l.toLowerCase()}@example.com`, name: `Sample Customer ${l}`,
      practice: ["Bayside Dental (sample)", "Coral Lab (sample)", "Grove Smiles (sample)", "Harbor Dental (sample)"][i], phone: `(305) 555-01${i + 1}${i + 1}`,
    }))).returning();
    type P = { variants: (typeof s.variants.$inferSelect)[]; name: string };
    const sale = async (
      n: number, daysAgo: number, customer: number,
      st: Pick<typeof s.orders.$inferInsert, "status" | "paymentStatus" | "fulfillmentStatus" | "fulfillment">,
      method: "card" | "ach" | "wire", items: [P, number, number][],
    ) => {
      const subtotalCents = items.reduce((t, [p, i, q]) => t + p.variants[i].priceCents * q, 0);
      const shippingCents = st.fulfillment === "ship" ? 1450 : 0;
      const placedAt = new Date(Date.now() - daysAgo * 86_400_000);
      const [o] = await tx.insert(s.orders).values({
        ...st, number: `ZD-${n}`, customerId: people[customer].id, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents, placedAt, isSample: true,
        shippingAddress: st.fulfillment === "ship" ? { line1: "200 Sample Avenue", city: "Tampa", state: "FL", zip: "33602" } : null,
      }).returning();
      await tx.insert(s.orderItems).values(items.map(([p, i, quantity]) => ({
        orderId: o.id, variantId: p.variants[i].id, name: p.name, sku: p.variants[i].sku, optionLabel: Object.values(p.variants[i].options).join(" / "),
        unitPriceCents: p.variants[i].priceCents, quantity,
      })));
      await tx.insert(s.payments).values({ orderId: o.id, method, status: st.paymentStatus!, amountCents: o.totalCents, createdAt: placedAt, receivedAt: st.paymentStatus === "paid" ? placedAt : null });
    };
    await sale(1001, 9, 0, { status: "completed", paymentStatus: "paid", fulfillmentStatus: "picked_up", fulfillment: "pickup" }, "card", [[disc, 1, 2]]);
    await sale(1002, 4, 1, { status: "open", paymentStatus: "processing", fulfillmentStatus: "unfulfilled", fulfillment: "ship" }, "ach", [[resin, 0, 1], [bur, 0, 1]]);
    await sale(1003, 2, 2, { status: "open", paymentStatus: "awaiting_transfer", fulfillmentStatus: "unfulfilled", fulfillment: "pickup" }, "wire", [[p2, 0, 1]]);
    await sale(1004, 0, 3, { status: "open", paymentStatus: "paid", fulfillmentStatus: "unfulfilled", fulfillment: "ship" }, "card", [[block, 0, 1], [disc, 8, 1]]);

    for (const [fulfillment, items] of [["pickup", [[disc, 3, 2], [bur, 1, 1]]], ["ship", [[resin, 0, 1]]]] as ["pickup" | "ship", [P, number, number][]][]) {
      const [c] = await tx.insert(s.carts).values({ token: randomBytes(24).toString("base64url"), fulfillment }).returning();
      await tx.insert(s.cartItems).values(items.map(([p, i, quantity]) => ({ cartId: c.id, variantId: p.variants[i].id, quantity })));
    }
  });
}
