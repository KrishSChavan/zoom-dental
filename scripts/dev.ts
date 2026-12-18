/**
 * Starts everything needed to run the site on this computer:
 *   tsx scripts/dev.ts            development server
 *   tsx scripts/dev.ts start      production build (run `npm run build` first)
 *   tsx scripts/dev.ts db         database only
 *   add --reset to start again with fresh sample data
 *
 * The local database is PGlite: Postgres in an npm package. This process is the
 * only one that opens its files, because two at once can corrupt them.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { seed, seedBasics, seedSamples } from "../src/db/seed";

const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith("--")) ?? "dev";
const reset = args.includes("--reset");

// On a host, settings come from its environment instead of .env.local.
if (!existsSync(".env.local") && !process.env.DATABASE_URL) {
  const password = randomBytes(9).toString("base64url");
  writeFileSync(".env.local", readFileSync(".env.example", "utf8").replace(/^ADMIN_PASSWORD=$/m, `ADMIN_PASSWORD=${password}`), { mode: 0o600 });
  console.log("Created .env.local. Your admin email and password are in it.");
}
if (existsSync(".env.local")) loadEnvFile(".env.local"); // values already set in the shell win

const url = new URL(process.env.DATABASE_URL!);
const isLocal = url.hostname === "127.0.0.1" && url.port !== "5432";
const dataDir = resolve(process.env.PGLITE_DIR ?? ".data/pg");

let stopDb = async () => {};
if (isLocal) {
  const port = Number(url.port);
  const busy = await new Promise<boolean>((done) => {
    const c = connect(port, url.hostname, () => { c.destroy(); done(true); }).on("error", () => done(false));
  });
  if (busy) {
    console.error(`Port ${port} is in use, so the site is probably already running. Stop it first (Ctrl+C in its window).`);
    process.exit(1);
  }
  if (reset) rmSync(dataDir, { recursive: true, force: true });
  mkdirSync(dataDir, { recursive: true });
  const pg = await PGlite.create(dataDir);
  const server = new PGLiteSocketServer({ db: pg, port, host: url.hostname, maxConnections: 10 });
  await server.start();
  stopDb = async () => { await server.stop(); await pg.close(); };
} else if (reset) {
  console.error("--reset only works on the local database.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const db = drizzle(pool, { schema, casing: "snake_case" });
await migrate(db, { migrationsFolder: "drizzle" });
const [{ n }] = await db.select({ n: count() }).from(schema.adminUsers);
if (n === 0) {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD to create the owner login.");
  // Sample products and orders only ever go into the local database.
  if (isLocal) await seed(db, { email, password });
  else await seedBasics(db, { email, password });
  console.log(isLocal ? "Added sample data." : "Created the owner login and categories.");
}
// SEED_SAMPLE=1 on a live database: add the sample products once, while it has none. No sample orders or customers.
if (!isLocal && process.env.SEED_SAMPLE === "1") {
  const [{ n: products }] = await db.select({ n: count() }).from(schema.products);
  const [{ n: hours }] = await db.select({ n: count() }).from(schema.demoAvailability);
  if (products === 0 && hours === 0) {
    await seedSamples(db, { activity: false });
    console.log("Added sample products. Remove SEED_SAMPLE once you have your own.");
  }
}
await pool.end();

let stopping = false;
const stop = async (code: number) => {
  if (stopping) return;
  stopping = true;
  await stopDb();
  process.exit(code);
};

if (mode === "db") {
  console.log("Database ready.");
  process.on("SIGINT", () => stop(0));
  process.on("SIGTERM", () => stop(0));
} else {
  const port = process.env.PORT ?? "3000";
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", mode, "-p", port], {
    stdio: "inherit", env: { ...process.env, ...(isLocal && { ALLOW_HTTP: "1" }) }, // local runs are plain http
  });
  child.on("exit", (code) => stop(code ?? 0));
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => child.kill(sig));
}
