import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { db, uid } from "./db";
import type { Session, User } from "./types";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "betz_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Defina SESSION_SECRET (mínimo 32 caracteres).");
  return s;
}

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(pw, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(expected, actual);
}

export function safeEqual(a: string, b: string) {
  const ha = createHmac("sha256", "cmp").update(a).digest();
  const hb = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(ha, hb);
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export async function createSession(s: Omit<Session, "exp">) {
  const payload = Buffer.from(JSON.stringify({ ...s, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function readSession(): Promise<Session | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    if (s.exp < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

/** Sessão válida e usuário ainda ativo (não bloqueado/excluído). */
export async function getSession(): Promise<Session | null> {
  const s = await readSession();
  if (!s) return null;
  if (s.role === "admin") return s;
  const [u] = await db().list<User>("users", { id: s.uid });
  if (!u || u.blocked) return null;
  return { ...s, name: u.name };
}

export async function requireUser() {
  const s = await getSession();
  if (!s) redirect("/entrar");
  return s;
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s || s.role !== "admin") redirect("/entrar");
  return s;
}

/* ---- limite de tentativas: 8 erros em 15 minutos bloqueiam aquele nome ---- */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 8;

export async function tooManyAttempts(key: string) {
  const rows = await db().list<{ id: string; at: string }>("login_attempts", { key });
  const since = Date.now() - WINDOW_MS;
  return rows.filter((r) => new Date(r.at).getTime() > since).length >= MAX_FAILS;
}

export async function recordFailure(key: string) {
  await db().insert("login_attempts", { id: uid(), key, at: new Date().toISOString() });
}

export async function clearFailures(key: string) {
  await db().remove("login_attempts", { key });
}

export const nameKey = (name: string) =>
  name.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
