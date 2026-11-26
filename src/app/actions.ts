"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, uid } from "@/lib/db";
import {
  clearFailures, createSession, destroySession, getSession, hashPassword, nameKey, recordFailure, safeEqual,
  tooManyAttempts, verifyPassword,
} from "@/lib/auth";
import { ensureSeeded, entryOf, snapshot } from "@/lib/data";
import type { EventRow, Selection, Settings, Sport, User, UserSport } from "@/lib/types";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const intOrNull = (fd: FormData, k: string, lo: number, hi: number) => {
  const v = str(fd, k);
  if (!v) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
};

/* ------------------------- acesso ------------------------- */

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  await ensureSeeded();
  const name = str(fd, "name");
  const password = String(fd.get("password") ?? "");
  if (!name || !password) return { error: "Preencha nome e senha." };
  const key = nameKey(name);
  if (await tooManyAttempts(key)) return { error: "Muitas tentativas. Espere 15 minutos e tente de novo." };

  const adminUser = process.env.ADMIN_USER ?? "admin";
  const adminPass = process.env.ADMIN_PASSWORD ?? "";
  if (key === nameKey(adminUser)) {
    if (adminPass && safeEqual(password, adminPass)) {
      await clearFailures(key);
      await createSession({ uid: "admin", role: "admin", name: "Admin" });
      redirect("/admin");
    }
    await recordFailure(key);
    return { error: "Nome ou senha incorretos." };
  }

  const [u] = await db().list<User>("users", { name_key: key });
  if (u && !u.password_hash) return { error: "Você ainda não tem senha. Toque em Criar conta e use este mesmo nome." };
  if (!u || !(await verifyPassword(password, u.password_hash))) {
    await recordFailure(key);
    return { error: "Nome ou senha incorretos." };
  }
  if (u.blocked) return { error: "Sua conta está bloqueada. Fale com o admin." };
  await clearFailures(key);
  await createSession({ uid: u.id, role: "user", name: u.name });
  redirect("/");
}

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  await ensureSeeded();
  const name = str(fd, "name").replace(/\s+/g, " ");
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");

  if (name.length < 2 || name.length > 40) return { error: "O nome precisa ter entre 2 e 40 caracteres." };
  if (!/^[\p{L}\p{N} .'-]+$/u.test(name)) return { error: "Use só letras, números e espaços no nome." };
  if (password.length < 6) return { error: "A senha precisa ter pelo menos 6 caracteres." };
  if (password !== confirm) return { error: "As senhas não batem." };
  const key = nameKey(name);
  if (key === nameKey(process.env.ADMIN_USER ?? "admin")) return { error: "Esse nome é reservado." };
  const [existing] = await db().list<User>("users", { name_key: key });
  if (existing && existing.password_hash) return { error: "Já existe alguém com esse nome. Use sobrenome ou apelido." };
  if (existing) {
    // o admin já tinha escalado essa pessoa: ela assume o perfil, com jogos e overall
    await db().update("users", { id: existing.id }, { name, password_hash: await hashPassword(password) });
    await createSession({ uid: existing.id, role: "user", name });
    redirect("/perfil?novo=1");
  }

  const id = uid();
  await db().insert("users", {
    id, name, name_key: key, password_hash: await hashPassword(password), photo: null, photo_v: null,
    height_cm: null, weight_kg: null, birth_year: null, training_per_week: null, cardio: null, strength: null,
    coordination: null, bio: null, blocked: false, created_at: new Date().toISOString(),
  });
  await createSession({ uid: id, role: "user", name });
  redirect("/perfil?novo=1");
}

export async function logout() {
  await destroySession();
  redirect("/entrar");
}

/* ------------------------- perfil ------------------------- */

async function me() {
  const s = await getSession();
  if (!s || s.role !== "user") throw new Error("Entre na sua conta.");
  return s;
}

export async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  const s = await me();
  const year = new Date().getFullYear();
  await db().update("users", { id: s.uid }, {
    height_cm: intOrNull(fd, "height_cm", 120, 230),
    weight_kg: intOrNull(fd, "weight_kg", 35, 200),
    birth_year: intOrNull(fd, "birth_year", year - 90, year - 14),
    training_per_week: intOrNull(fd, "training_per_week", 0, 7),
    cardio: intOrNull(fd, "cardio", 1, 5),
    strength: intOrNull(fd, "strength", 1, 5),
    coordination: intOrNull(fd, "coordination", 1, 5),
    bio: str(fd, "bio").slice(0, 160) || null,
  });

  const sports = await db().list<Sport>("sports");
  const mine = await db().list<UserSport>("user_sports", { user_id: s.uid });
  for (const sp of sports) {
    const p = `sp_${sp.id}_`;
    if (!fd.has(p + "level")) continue;
    const row = {
      years: intOrNull(fd, p + "years", 0, 60) ?? 0,
      level: intOrNull(fd, p + "level", 1, 5) ?? 1,
      per_month: intOrNull(fd, p + "per_month", 0, 30) ?? 0,
      competed: fd.get(p + "competed") === "on",
    };
    const ex = mine.find((m) => m.sport_id === sp.id);
    const untouched = row.years === 0 && row.level === 1 && row.per_month === 0 && !row.competed;
    if (!ex && untouched) continue;
    if (ex) await db().update("user_sports", { id: ex.id }, row);
    else await db().insert("user_sports", { id: uid(), user_id: s.uid, sport_id: sp.id, ovr_delta: 0, ovr_override: null, ...row });
  }
  revalidatePath("/", "layout");
  return { ok: "Perfil salvo. Seu overall foi recalculado." };
}

export async function savePhoto(dataUrl: string): Promise<FormState> {
  const s = await me();
  if (!/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return { error: "Formato de imagem inválido." };
  if (dataUrl.length > 300_000) return { error: "Imagem grande demais." };
  await db().update("users", { id: s.uid }, { photo: dataUrl, photo_v: Date.now() % 1_000_000_000 });
  revalidatePath("/", "layout");
  return { ok: "Foto atualizada." };
}

export async function removePhoto(): Promise<FormState> {
  const s = await me();
  await db().update("users", { id: s.uid }, { photo: null, photo_v: null });
  revalidatePath("/", "layout");
  return { ok: "Foto removida." };
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const s = await me();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const [u] = await db().list<User>("users", { id: s.uid });
  if (!u || !(await verifyPassword(current, u.password_hash))) return { error: "Senha atual incorreta." };
  if (next.length < 6) return { error: "A nova senha precisa ter pelo menos 6 caracteres." };
  await db().update("users", { id: s.uid }, { password_hash: await hashPassword(next) });
  return { ok: "Senha alterada." };
}

/* ------------------------- bolão ------------------------- */

export type CartelaResult = { ok: true; message: string } | { ok: false; error: string };

async function bettor(): Promise<{ error: string } | { session: NonNullable<Awaited<ReturnType<typeof getSession>>> }> {
  const s = await getSession();
  if (!s) return { error: "Entre na sua conta para jogar." };
  if (s.role === "admin") return { error: "O admin é o juiz: não joga o bolão." };
  return { session: s };
}

/**
 * Salva a cartela de um jogo: um palpite por mercado. Uma cartela por pessoa por jogo,
 * editável até as apostas fecharem. A entrada é cobrada uma vez, no valor fixo.
 */
export async function saveCartela(eventId: string, selectionIds: string[]): Promise<CartelaResult> {
  const who = await bettor();
  if ("error" in who) return { ok: false, error: who.error };
  const s = await snapshot();
  const event = s.events.find((e) => e.id === eventId);
  if (!event || event.status !== "open" || new Date(event.closes_at).getTime() <= Date.now())
    return { ok: false, error: "As apostas deste bolão já fecharam." };

  const ids = [...new Set(selectionIds)].slice(0, 40);
  const sels = ids.map((id) => s.selections.find((x) => x.id === id && x.event_id === eventId)).filter(Boolean) as Selection[];
  if (!sels.length) return { ok: false, error: "Marque pelo menos um palpite." };
  if (sels.length !== ids.length) return { ok: false, error: "Algum palpite não existe mais. Recarregue a página." };
  if (new Set(sels.map((x) => x.market_id)).size !== sels.length) return { ok: false, error: "Marque só um palpite por pergunta." };

  const mine = s.tickets.filter((t) => t.user_id === who.session.uid);
  const existing = mine.find((t) => s.legs.some((l) => l.ticket_id === t.id && l.event_id === eventId));
  const max = sels.reduce((a, x) => a + x.odd, 0);
  let tid = existing?.id;
  if (existing) {
    await db().remove("legs", { ticket_id: existing.id });
    await db().update("tickets", { id: existing.id }, { odd: max });
  } else {
    tid = uid();
    await db().insert("tickets", {
      id: tid, user_id: who.session.uid, stake: entryOf(s), odd: max, status: "pending", payout: 0, created_at: new Date().toISOString(),
    });
  }
  await db().insert(
    "legs",
    sels.map((sel) => ({
      id: uid(), ticket_id: tid, selection_id: sel.id, event_id: eventId, odd: sel.odd,
      label: sel.label, market_label: s.markets.find((m) => m.id === sel.market_id)?.label ?? "", event_title: event.title, outcome: null,
    })),
  );
  revalidatePath("/", "layout");
  return { ok: true, message: existing ? "Cartela atualizada." : "Cartela registrada. Boa sorte!" };
}

/** Sai do bolão antes de fechar: apaga a cartela e a entrada volta. */
export async function leaveCartela(eventId: string): Promise<CartelaResult> {
  const who = await bettor();
  if ("error" in who) return { ok: false, error: who.error };
  const s = await snapshot();
  const event = s.events.find((e) => e.id === eventId);
  if (!event || event.status !== "open" || new Date(event.closes_at).getTime() <= Date.now())
    return { ok: false, error: "As apostas já fecharam: não dá mais para sair." };
  const t = s.tickets.find((x) => x.user_id === who.session.uid && s.legs.some((l) => l.ticket_id === x.id && l.event_id === eventId));
  if (!t) return { ok: false, error: "Você não tem cartela neste bolão." };
  await db().remove("legs", { ticket_id: t.id });
  await db().remove("tickets", { id: t.id });
  revalidatePath("/", "layout");
  return { ok: true, message: "Você saiu do bolão." };
}
