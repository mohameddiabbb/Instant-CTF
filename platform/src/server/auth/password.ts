import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

const COST = 12;
// No look-alike characters (0/O, 1/l/I) so printed login slips are easy to type.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export function hashPassword(password: string) {
  return bcrypt.hash(password, COST);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/** A precomputed hash used to keep login timing the same for unknown users. */
let dummyHash: Promise<string> | undefined;
export function dummyVerify(password: string) {
  dummyHash ??= bcrypt.hash("instant-ctf-dummy-password", COST);
  return dummyHash.then((h) => bcrypt.compare(password, h)).then(() => false);
}

export function generatePassword(length = 12) {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
