export type Result<T = undefined> =
  | (T extends undefined ? { ok: true; data?: undefined } : { ok: true; data: T })
  | { ok: false; error: string };

/** Thrown by business rules. The message is written for the person using the site. */
export class UserError extends Error {}

/** The Postgres error code behind a Drizzle error, if there is one. */
export function pgCode(e: unknown): string | undefined {
  for (let x = e; x instanceof Error; x = x.cause) {
    if ("code" in x && typeof x.code === "string") return x.code;
  }
}
