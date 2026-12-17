import "server-only";
import { randomBytes } from "node:crypto";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { UserError } from "./result";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
const NAME = /^[0-9a-f]{32}\.(jpg|png|webp)$/;
const dir = () => resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR || ".data/uploads");

/** The first bytes say what a file really is. Its name and stated type can be anything. */
function kindOf(b: Buffer): keyof typeof TYPES | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Saves a photo and returns the address it is served from. */
export async function saveUpload(file: File) {
  if (file.size > MAX_BYTES) throw new UserError("That photo is over 5 MB. Choose a smaller one.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = kindOf(bytes);
  if (!kind) throw new UserError("That file is not a JPEG, PNG or WebP photo.");
  // Re-encoding drops hidden data such as the GPS location, and turns the photo the right way up.
  const clean = await sharp(bytes).rotate().toBuffer().catch(() => {
    throw new UserError("That file is not a JPEG, PNG or WebP photo.");
  });
  const name = `${randomBytes(16).toString("hex")}.${kind}`;
  await mkdir(dir(), { recursive: true });
  await writeFile(join(dir(), name), clean, { flag: "wx" });
  return `/media/${name}`;
}

/** Only names this file made up are ever looked for on disk. */
export async function readUpload(name: string) {
  const kind = NAME.exec(name)?.[1] as keyof typeof TYPES | undefined;
  if (!kind) return null;
  try {
    return { bytes: await readFile(join(dir(), name)), type: TYPES[kind] };
  } catch {
    return null;
  }
}

const nameIn = (url: string) => (url.startsWith("/media/") && NAME.test(url.slice(7)) ? url.slice(7) : null);

export async function uploadExists(url: string) {
  const name = nameIn(url);
  return !!name && access(join(dir(), name)).then(() => true, () => false);
}

export async function deleteUpload(url: string) {
  const name = nameIn(url);
  if (name) await rm(join(dir(), name), { force: true });
}
