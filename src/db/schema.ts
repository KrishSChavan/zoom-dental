import { sql } from "drizzle-orm";
import {
  boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey,
  real, text, timestamp, unique, uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const at = () => timestamp({ withTimezone: true });
const createdAt = () => at().notNull().defaultNow();
const updatedAt = () => at().notNull().defaultNow().$onUpdate(() => new Date());

export const productType = pgEnum("product_type", ["equipment", "consumable"]);
export const fulfillmentMethod = pgEnum("fulfillment_method", ["pickup", "ship"]);
export const orderStatus = pgEnum("order_status", ["open", "completed", "cancelled"]);
export const paymentStatus = pgEnum("payment_status", [
  "unpaid", "awaiting_transfer", "processing", "under_review", "paid",
  "partially_paid", "failed", "returned", "partially_refunded", "refunded",
]);
export const paymentMethod = pgEnum("payment_method", ["card", "ach", "wire"]);
export const fulfillmentStatus = pgEnum("fulfillment_status", [
  "unfulfilled", "ready_for_pickup", "picked_up", "shipped", "delivered",
]);
export const demoStatus = pgEnum("demo_status", ["requested", "confirmed", "completed", "cancelled"]);
export const movementReason = pgEnum("movement_reason", [
  "initial", "received", "count", "damaged", "sold", "returned", "other",
]);

export const categories = pgTable("categories", {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  type: productType().notNull(),
  blurb: text().notNull().default(""),
  sort: integer().notNull().default(0),
});

export const brands = pgTable("brands", {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
});

export type Spec = { label: string; value: string };

export const products = pgTable("products", {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  type: productType().notNull(),
  categoryId: integer().notNull().references(() => categories.id),
  brandId: integer().references(() => brands.id),
  tagline: text().notNull().default(""),
  description: text().notNull().default(""),
  highlights: jsonb().$type<string[]>().notNull().default([]),
  specs: jsonb().$type<Spec[]>().notNull().default([]),
  /** Names of the choices a customer makes, in order. Example: ["Shade", "Height"] */
  optionNames: jsonb().$type<string[]>().notNull().default([]),
  /** Which placeholder drawing to show when there is no photo. */
  art: text().notNull().default("box"),
  brochureUrl: text(),
  showPrice: boolean().notNull().default(false),
  buyOnline: boolean().notNull().default(false),
  visible: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.type, t.visible), index().on(t.categoryId)]);

export const productImages = pgTable("product_images", {
  id: id(),
  productId: integer().notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text().notNull(),
  alt: text().notNull().default(""),
  sort: integer().notNull().default(0),
}, (t) => [index().on(t.productId)]);

/** The thing that is actually priced, counted, sold and shipped. */
export const variants = pgTable("variants", {
  id: id(),
  productId: integer().notNull().references(() => products.id, { onDelete: "cascade" }),
  sku: text().notNull().unique(),
  options: jsonb().$type<Record<string, string>>().notNull().default({}),
  priceCents: integer().notNull(),
  stock: integer().notNull().default(0),
  lowStockAt: integer().notNull().default(5),
  // Packed size and weight. FedEx rates will need all four.
  weightLb: real(),
  lengthIn: real(),
  widthIn: real(),
  heightIn: real(),
  active: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
}, (t) => [
  index().on(t.productId),
  check("variants_stock_not_negative", sql`${t.stock} >= 0`),
  check("variants_price_not_negative", sql`${t.priceCents} >= 0`),
]);

export const adminUsers = pgTable("admin_users", {
  id: id(),
  email: text().notNull().unique(),
  name: text().notNull(),
  passwordHash: text().notNull(),
  createdAt: createdAt(),
});

export const adminSessions = pgTable("admin_sessions", {
  tokenHash: text().primaryKey(),
  userId: integer().notNull().references(() => adminUsers.id, { onDelete: "cascade" }),
  expiresAt: at().notNull(),
  createdAt: createdAt(),
});

export const carts = pgTable("carts", {
  id: id(),
  token: text().notNull().unique(),
  fulfillment: fulfillmentMethod().notNull().default("pickup"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const cartItems = pgTable("cart_items", {
  cartId: integer().notNull().references(() => carts.id, { onDelete: "cascade" }),
  variantId: integer().notNull().references(() => variants.id, { onDelete: "cascade" }),
  quantity: integer().notNull(),
  addedAt: createdAt(),
}, (t) => [
  primaryKey({ columns: [t.cartId, t.variantId] }),
  check("cart_items_quantity_positive", sql`${t.quantity} > 0`),
]);

export const customers = pgTable("customers", {
  id: id(),
  email: text().notNull().unique(),
  name: text().notNull(),
  practice: text().notNull().default(""),
  phone: text().notNull().default(""),
  createdAt: createdAt(),
});

export type Address = { line1: string; line2?: string; city: string; state: string; zip: string };

export const orders = pgTable("orders", {
  id: id(),
  /** 20 characters at most: Authorize.net's invoice number limit. */
  number: text().notNull().unique(),
  customerId: integer().notNull().references(() => customers.id),
  status: orderStatus().notNull().default("open"),
  paymentStatus: paymentStatus().notNull().default("unpaid"),
  fulfillmentStatus: fulfillmentStatus().notNull().default("unfulfilled"),
  fulfillment: fulfillmentMethod().notNull(),
  shippingAddress: jsonb().$type<Address>(),
  subtotalCents: integer().notNull(),
  shippingCents: integer().notNull().default(0),
  taxCents: integer().notNull().default(0),
  totalCents: integer().notNull(),
  note: text().notNull().default(""),
  isSample: boolean().notNull().default(false),
  placedAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: integer().notNull().references(() => orders.id, { onDelete: "cascade" }),
  variantId: integer().references(() => variants.id, { onDelete: "set null" }),
  // Copied at the time of sale so later edits never rewrite history.
  name: text().notNull(),
  sku: text().notNull(),
  optionLabel: text().notNull().default(""),
  unitPriceCents: integer().notNull(),
  quantity: integer().notNull(),
}, (t) => [index().on(t.orderId)]);

export const payments = pgTable("payments", {
  id: id(),
  orderId: integer().notNull().references(() => orders.id, { onDelete: "cascade" }),
  method: paymentMethod().notNull(),
  status: paymentStatus().notNull(),
  amountCents: integer().notNull(),
  /** Bank or processor reference. Never a card or account number. */
  reference: text().notNull().default(""),
  note: text().notNull().default(""),
  adminUserId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  receivedAt: at(),
  createdAt: createdAt(),
}, (t) => [index().on(t.orderId)]);

export const inventoryMovements = pgTable("inventory_movements", {
  id: id(),
  variantId: integer().notNull().references(() => variants.id, { onDelete: "cascade" }),
  delta: integer().notNull(),
  stockAfter: integer().notNull(),
  reason: movementReason().notNull(),
  note: text().notNull().default(""),
  adminUserId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index().on(t.variantId, t.createdAt)]);

// A custom migration adds an exclusion constraint here: two live bookings can never overlap.
export const demoBookings = pgTable("demo_bookings", {
  id: id(),
  /** Unguessable ID used in the customer's confirmation link. */
  publicId: text().notNull().unique(),
  status: demoStatus().notNull().default("requested"),
  startsAt: at().notNull(),
  endsAt: at().notNull(),
  name: text().notNull(),
  practice: text().notNull(),
  email: text().notNull(),
  phone: text().notNull(),
  address: jsonb().$type<Address>().notNull(),
  customerNote: text().notNull().default(""),
  adminNote: text().notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.startsAt), check("demo_ends_after_start", sql`${t.endsAt} > ${t.startsAt}`)]);

export const demoBookingProducts = pgTable("demo_booking_products", {
  bookingId: integer().notNull().references(() => demoBookings.id, { onDelete: "cascade" }),
  productId: integer().notNull().references(() => products.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.bookingId, t.productId] })]);

/** Weekly hours. Minutes are counted from midnight, Miami time. */
export const demoAvailability = pgTable("demo_availability", {
  id: id(),
  weekday: integer().notNull(), // 0 = Sunday
  startMinute: integer().notNull(),
  endMinute: integer().notNull(),
}, (t) => [
  uniqueIndex().on(t.weekday, t.startMinute),
  check("availability_valid", sql`${t.weekday} between 0 and 6 and ${t.startMinute} >= 0 and ${t.endMinute} <= 1440 and ${t.endMinute} > ${t.startMinute}`),
]);

export const demoBlocks = pgTable("demo_blocks", {
  id: id(),
  day: date({ mode: "string" }).notNull().unique(),
  reason: text().notNull().default(""),
});

export const siteContent = pgTable("site_content", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: updatedAt(),
});

/** Links our records to outside systems such as QuickBooks. */
export const externalMappings = pgTable("external_mappings", {
  id: id(),
  provider: text().notNull(),
  entity: text().notNull(),
  entityId: integer().notNull(),
  externalId: text().notNull(),
  syncedAt: at(),
}, (t) => [
  unique().on(t.provider, t.entity, t.entityId),
  unique("external_mappings_external_unique").on(t.provider, t.entity, t.externalId),
]);
