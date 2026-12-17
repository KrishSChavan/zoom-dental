import "server-only";

/**
 * Plug-in points for later phases. Nothing here contacts an outside service.
 * Each phase replaces one stand-in below; the rest of the app does not change.
 */

/** Phase 3: Authorize.net Accept Hosted. Card and bank details never reach this app. */
export interface PaymentProvider {
  readonly connected: boolean;
  startCheckout(input: { orderNumber: string; amountCents: number; email: string }): Promise<{ redirectUrl: string }>;
}

export type Parcel = { weightLb: number; lengthIn: number; widthIn: number; heightIn: number };
export type ShippingRate = { service: string; label: string; costCents: number; arrives?: string };
/** Phase 4: FedEx REST rates, cheapest first. */
export interface ShippingProvider {
  readonly connected: boolean;
  getRates(input: { toZip: string; toState: string; residential: boolean; parcels: Parcel[] }): Promise<ShippingRate[]>;
}

/** Phase 2: Resend. */
export interface EmailProvider {
  readonly connected: boolean;
  send(input: { to: string; subject: string; text: string }): Promise<void>;
}

/** Phase 5: QuickBooks Online. */
export interface AccountingProvider {
  readonly connected: boolean;
  recordSale(orderId: number): Promise<{ externalId: string }>;
}

const notConnected = (what: string) => async (): Promise<never> => {
  throw new Error(`${what} is not connected yet. See PLAN.md.`);
};

export const payment: PaymentProvider = { connected: false, startCheckout: notConnected("Online payment") };
export const shipping: ShippingProvider = { connected: false, getRates: notConnected("FedEx") };
export const email: EmailProvider = { connected: false, send: notConnected("Email") };
export const accounting: AccountingProvider = { connected: false, recordSale: notConnected("QuickBooks") };
