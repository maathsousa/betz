"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { db, uid } from "@/lib/db";
import { getSession, hashPassword, nameKey } from "@/lib/auth";
import { cancelEvent, generateMarkets, ovrOf, settleEvent, sideOvr, snapshot } from "@/lib/data";
import { raceMarket, toPoints, type RaceTemplate } from "@/lib/odds";
import { brInputToIso } from "@/lib/format";
import { ICONS } from "@/lib/defaults";
import type { AttrKey, EventResult, Format, Scoring, UserSport } from "@/lib/types";
import type { FormState } from "../actions";

async function admin() {
  const s = await getSession();
  if (!s || s.role !== "admin") throw new Error("Acesso negado.");
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(",", ".");
  return v === "" ? null : Number(v);
};

/** Erro esperado de um botão do admin: volta como valor para a mensagem aparecer na tela. */
export type ActionError = { error: string } | void;

const done = (path?: string) => {
  revalidatePath("/", "layout");
  if (path) redirect(path);
};

/* ------------------------- configurações ------------------------- */

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const entry = num(fd, "entry");
  if (entry == null || !Number.isFinite(entry) || entry <= 0 || entry > 100000) return { error: "Defina o valor da entrada, maior que zero." };
  await db().update("settings", { id: 1 }, { min_stake: entry });
  done();
  return { ok: "Valor da entrada salvo. Vale para as próximas cartelas." };
}

/* ------------------------- categorias ------------------------- */

export async function saveSport(_: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const icon = str(fd, "icon");
  const color = str(fd, "color");
  const format = str(fd, "format") as Format;
  const scoring = str(fd, "scoring") as Scoring;
  if (name.length < 2) return { error: "Dê um nome para a categoria." };
  if (!(ICONS as readonly string[]).includes(icon)) return { error: "Ícone inválido." };
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Cor inválida." };
  if (!["duel", "duel_draw", "multi"].includes(format)) return { error: "Formato inválido." };
  if (!["sets", "goals", "none"].includes(scoring)) return { error: "Placar inválido." };
  const weights: Partial<Record<AttrKey, number>> = {};
  for (const k of ["VEL", "RES", "FOR", "TEC", "REF", "EXP", "ALT"] as AttrKey[]) {
    const w = num(fd, "w_" + k) ?? 0;
    if (w > 0) weights[k] = Math.min(5, w);
  }
  if (!Object.keys(weights).length) return { error: "Dê peso a pelo menos um atributo." };
  const params: Record<string, number> = {};
  const bo = num(fd, "best_of");
  const ag = num(fd, "avg_goals");
  if (scoring === "sets") params.best_of = bo && bo % 2 === 1 ? Math.min(7, bo) : 3;
  if (scoring === "goals") params.avg_goals = ag && ag > 0 ? Math.min(30, ag) : 3;
  const row = {
    name, icon, color, format: format === "multi" ? "multi" : format, scoring: format === "multi" ? "none" : scoring,
    params, weights, active: fd.get("active") === "on",
  };
  if (id) await db().update("sports", { id }, row);
  else {
    const all = await db().list<{ sort: number }>("sports");
    await db().insert("sports", { id: uid(), sort: all.length + 1, ...row });
  }
  done("/admin/categorias");
  return { ok: "Categoria salva." };
}

/* ------------------------- eventos ------------------------- */

export interface NewEventInput {
  sport_id: string;
  title: string;
  location: string;
  starts_at: string;
  closes_at: string;
  best_of: string;
  avg_goals: string;
  sides: { label: string; members: string[] }[];
}

export async function createEvent(input: NewEventInput): Promise<FormState> {
  await admin();
  const s = await snapshot();
  const sport = s.sports.find((x) => x.id === input.sport_id);
  if (!sport) return { error: "Escolha a categoria." };
  const sides = input.sides
    .map((x) => ({ label: x.label.trim().slice(0, 40), members: [...new Set(x.members)].filter((m) => s.users.some((u) => u.id === m)) }))
    .filter((x) => x.members.length);
  if (sport.format !== "multi" && sides.length !== 2) return { error: "Um confronto precisa de exatamente 2 lados com atletas." };
  if (sport.format === "multi" && sides.length < 2) return { error: "Adicione pelo menos 2 competidores." };
  const allMembers = sides.flatMap((x) => x.members);
  if (new Set(allMembers).size !== allMembers.length) return { error: "A mesma pessoa está em dois lados." };
  const starts = brInputToIso(input.starts_at);
  const closes = brInputToIso(input.closes_at || input.starts_at);
  if (!starts) return { error: "Defina a data e hora do jogo." };
  if (new Date(closes) > new Date(starts)) return { error: "O prazo das apostas precisa ser antes (ou na hora) do jogo." };

  const names = (ids: string[]) => {
    const n = ids.map((id) => s.users.find((u) => u.id === id)!.name.split(" ")[0]);
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}` : n[0];
  };
  const finalSides = sides.map((x, i) => ({ id: uid(), label: x.label || names(x.members), members: x.members, position: i }));
  const title =
    input.title.trim().slice(0, 80) ||
    (sport.format === "multi" ? `${sport.name}: ${finalSides.length} competidores` : `${finalSides[0].label} x ${finalSides[1].label}`);
  const params: Record<string, number> = {};
  const bo = Number(input.best_of);
  const ag = Number(String(input.avg_goals).replace(",", "."));
  if (sport.scoring === "sets" && bo && bo % 2 === 1) params.best_of = Math.min(7, bo);
  if (sport.scoring === "goals" && ag > 0) params.avg_goals = Math.min(30, ag);

  const id = uid();
  await db().insert("events", {
    id, sport_id: sport.id, title, location: input.location.trim().slice(0, 60) || null, starts_at: starts, closes_at: closes,
    status: "draft", max_stake: null, params, result: null,
    created_at: new Date().toISOString(), settled_at: null,
  });
  await db().insert("sides", finalSides.map((x) => ({ ...x, event_id: id })));
  await generateMarkets(id);
  done(`/admin/eventos/${id}`);
  return undefined;
}

export async function updateEventInfo(eventId: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const starts = brInputToIso(str(fd, "starts_at"));
  const closes = brInputToIso(str(fd, "closes_at"));
  if (!starts || !closes) return { error: "Preencha as datas." };
  if (new Date(closes) > new Date(starts)) return { error: "O prazo das apostas precisa ser antes (ou na hora) do jogo." };
  await db().update("events", { id: eventId }, {
    title: str(fd, "title").slice(0, 80) || "Jogo",
    location: str(fd, "location").slice(0, 60) || null,
    starts_at: starts,
    closes_at: closes,
  });
  done();
  return { ok: "Dados do jogo salvos." };
}

export async function saveOdds(eventId: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const s = await snapshot();
  const sels = s.selections.filter((x) => x.event_id === eventId);
  for (const sel of sels) {
    const v = num(fd, "pts_" + sel.id);
    if (v == null) continue;
    if (!Number.isFinite(v) || v < 1 || v > 999) return { error: `Pontos inválidos em "${sel.label}". Use de 1 a 999.` };
    const o = Math.round(v);
    if (o !== sel.odd) await db().update("selections", { id: sel.id }, { base_odd: o, odd: o });
  }
  done();
  return { ok: "Pontos salvos." };
}

export async function regenerateOdds(eventId: string): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  if (s.legs.some((l) => l.event_id === eventId)) return { error: "Já tem cartela neste bolão." };
  await generateMarkets(eventId);
  done();
}

export async function publishEvent(eventId: string) {
  await admin();
  await db().update("events", { id: eventId, status: "draft" }, { status: "open" });
  done();
}

export async function unpublishEvent(eventId: string): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  if (s.legs.some((l) => l.event_id === eventId)) return { error: "Já tem cartela neste bolão." };
  await db().update("events", { id: eventId, status: "open" }, { status: "draft" });
  done();
}

export async function deleteEvent(eventId: string): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  if (s.legs.some((l) => l.event_id === eventId)) return { error: "Já tem cartela: cancele o bolão em vez de excluir." };
  await db().remove("selections", { event_id: eventId });
  await db().remove("markets", { event_id: eventId });
  await db().remove("sides", { event_id: eventId });
  await db().remove("events", { id: eventId });
  done("/admin");
}

export async function settle(eventId: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const s = await snapshot();
  const e = s.events.find((x) => x.id === eventId);
  if (!e) return { error: "Jogo não encontrado." };
  const sport = s.sports.find((x) => x.id === e.sport_id)!;
  const sides = s.sides.filter((x) => x.event_id === e.id);
  let result: EventResult;
  if (sport.format === "multi" || sides.length > 2) {
    const order = sides.map((_, i) => str(fd, "pos_" + (i + 1))).filter(Boolean);
    if (order.length !== sides.length || new Set(order).size !== order.length)
      return { error: "Defina uma posição diferente para cada competidor." };
    result = { type: "order", order };
  } else if (sport.scoring === "none") {
    const w = str(fd, "winner");
    if (!w) return { error: "Escolha o vencedor." };
    result = { type: "winner", winner: w };
  } else {
    const a = num(fd, "score_a");
    const b = num(fd, "score_b");
    if (a == null || b == null || a < 0 || b < 0) return { error: "Preencha o placar." };
    if (sport.format === "duel" && a === b) return { error: "Este esporte não tem empate. Confira o placar." };
    if (sport.scoring === "sets") {
      const k = Math.ceil((e.params.best_of ?? sport.params.best_of ?? 3) / 2);
      if (Math.max(a, b) !== k || Math.min(a, b) >= k)
        return { error: `Num melhor de ${k * 2 - 1}, o vencedor fecha com ${k} sets.` };
    }
    result = { type: "score", a: Math.round(a), b: Math.round(b) };
  }
  // mercados criados pelo admin: a opção que ganhou, ou "void" para devolver
  const custom: Record<string, string> = {};
  for (const m of s.markets.filter((x) => x.event_id === e.id && x.kind === "custom")) {
    const pick = str(fd, "custom_" + m.id);
    const valid = pick === "void" || s.selections.some((x) => x.id === pick && x.market_id === m.id);
    if (!valid) return { error: `Escolha quem levou "${m.label}" (ou anule o mercado).` };
    custom[m.id] = pick;
  }
  if (Object.keys(custom).length) result = { ...result, custom };
  await settleEvent(eventId, result);
  done();
  return { ok: "Jogo finalizado e apostas pagas." };
}

/* ------------------------- mercados do admin ------------------------- */

export async function addCustomMarket(eventId: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const s = await snapshot();
  const e = s.events.find((x) => x.id === eventId);
  if (!e || e.status === "settled" || e.status === "cancelled") return { error: "Este jogo já terminou." };
  const label = str(fd, "label").slice(0, 80);
  if (label.length < 3) return { error: "Escreva a pergunta do mercado. Ex.: Quem faz o melhor pace?" };

  const sides = s.sides.filter((x) => x.event_id === e.id);
  const fromSides = fd.get("from_sides") === "on";
  // competidores (se marcado) + as opções escritas à mão, que também servem de "a mais"
  const options: { label: string; key: string; odd: number | null }[] = fromSides
    ? sides.map((x) => ({ label: x.label, key: x.id, odd: null }))
    : [];
  let extra = 0;
  for (const line of str(fd, "options").split(/\r?\n/)) {
    const raw = line.trim();
    if (!raw) continue;
    // "Opção" ou "Opção; 25"
    const m = raw.match(/^(.*?)\s*[;|]\s*(\d+(?:[.,]\d+)?)$/);
    const name = (m ? m[1] : raw).trim().slice(0, 50);
    const odd = m ? Math.round(Number(m[2].replace(",", "."))) : null;
    if (odd != null && (!Number.isFinite(odd) || odd < 1 || odd > 999)) return { error: `Pontos inválidos em "${name}". Use de 1 a 999.` };
    if (name) options.push({ label: name, key: `opt${++extra}`, odd });
  }
  if (options.length < 2) return { error: "Coloque pelo menos 2 opções, uma por linha." };
  if (options.length > 20) return { error: "No máximo 20 opções por mercado." };
  if (new Set(options.map((o) => o.label.toLowerCase())).size !== options.length) return { error: "Tem opção repetida." };

  // sem odd definida: competidores herdam a odd de vencedor; o resto fica com chances iguais
  const winner = s.markets.find((m) => m.event_id === e.id && m.kind === "winner");
  const winnerOdd = (key: string) => s.selections.find((x) => x.market_id === winner?.id && x.key === key)?.base_odd;
  const even = toPoints(1 / options.length);
  const mid = uid();
  const sort = s.markets.filter((m) => m.event_id === e.id).length + 10;
  await db().insert("markets", { id: mid, event_id: e.id, kind: "custom", label, line: null, sort });
  await db().insert(
    "selections",
    options.map((o, i) => {
      const odd = o.odd ?? (fromSides ? winnerOdd(o.key) : undefined) ?? even;
      return { id: uid(), market_id: mid, event_id: e.id, label: o.label, key: o.key, base_odd: odd, odd, outcome: null, sort: i };
    }),
  );
  done();
  return { ok: `Pergunta "${label}" criada.` };
}

/** Pergunta pronta de corrida: top 5, lanterna ou duelo entre duas pessoas. */
export async function addRaceMarket(eventId: string, kind: RaceTemplate, pair?: [string, string]): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  const e = s.events.find((x) => x.id === eventId);
  if (!e || e.status === "settled" || e.status === "cancelled") return { error: "Este bolão já terminou." };
  const sport = s.sports.find((x) => x.id === e.sport_id)!;
  const sides = s.sides.filter((x) => x.event_id === e.id).map((x) => ({ id: x.id, label: x.label, ovr: sideOvr(s, x, sport) }));
  if (sides.length < 3) return { error: "Precisa de pelo menos 3 competidores." };
  if (kind === "top5" && sides.length < 7) return { error: "Top 5 só faz sentido com 7 competidores ou mais." };
  const existing = s.markets.filter((m) => m.event_id === e.id);
  if (kind !== "duel" && existing.some((m) => m.kind === kind)) return { error: "Essa pergunta já está na cartela." };
  const built = raceMarket(kind, sides, pair);
  if (!built) return { error: "Escolha duas pessoas diferentes para o duelo." };
  if (existing.some((m) => m.label === built.label)) return { error: "Esse duelo já está na cartela." };
  const mid = uid();
  await db().insert("markets", { id: mid, event_id: e.id, kind, label: built.label, line: null, sort: existing.length + 10 });
  await db().insert(
    "selections",
    built.selections.map((o, i) => ({
      id: uid(), market_id: mid, event_id: e.id, label: o.label, key: o.key, base_odd: o.points, odd: o.points, outcome: null, sort: i,
    })),
  );
  done();
}

/** Tira uma pergunta da cartela (qualquer uma), desde que ninguém tenha palpitado nela. */
export async function deleteCustomMarket(marketId: string): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  const m = s.markets.find((x) => x.id === marketId);
  if (!m) return { error: "Pergunta não encontrada." };
  const sels = s.selections.filter((x) => x.market_id === m.id).map((x) => x.id);
  if (s.legs.some((l) => sels.includes(l.selection_id))) return { error: "Já tem palpite nesta pergunta." };
  const e = s.events.find((x) => x.id === m.event_id);
  if (e && (e.status === "settled" || e.status === "cancelled")) return { error: "Este bolão já terminou." };
  await db().remove("selections", { market_id: m.id });
  await db().remove("markets", { id: m.id });
  done();
}

/** Tira uma opção de uma pergunta. A pergunta precisa continuar com pelo menos 2 opções. */
export async function deleteOption(selectionId: string): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  const sel = s.selections.find((x) => x.id === selectionId);
  if (!sel) return { error: "Opção não encontrada." };
  const e = s.events.find((x) => x.id === sel.event_id);
  if (e && (e.status === "settled" || e.status === "cancelled")) return { error: "Este bolão já terminou." };
  if (s.legs.some((l) => l.selection_id === sel.id)) return { error: "Alguém já marcou essa opção." };
  if (s.selections.filter((x) => x.market_id === sel.market_id).length <= 2)
    return { error: "A pergunta precisa de pelo menos 2 opções. Exclua a pergunta inteira." };
  await db().remove("selections", { id: sel.id });
  done();
}

export async function cancel(eventId: string): Promise<ActionError> {
  await admin();
  try {
    await cancelEvent(eventId);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não deu para cancelar." };
  }
  done();
}

/* ------------------------- atletas ------------------------- */

export type GuestResult = { error: string } | { id: string; name: string; ovr: Record<string, number> };

/**
 * Pré-cadastro: o admin escala alguém que ainda não tem conta. Fica sem senha até a
 * pessoa criar a conta com o mesmo nome; aí ela assume o perfil.
 * `ovrRaw` (opcional) fixa o overall estimado no esporte `sportId`.
 */
export async function createGuest(nameRaw: string, sportId?: string, ovrRaw?: string): Promise<GuestResult> {
  await admin();
  const name = String(nameRaw ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) return { error: "O nome precisa ter entre 2 e 40 caracteres." };
  if (!/^[\p{L}\p{N} .'-]+$/u.test(name)) return { error: "Use só letras, números e espaços no nome." };
  const key = nameKey(name);
  if (key === nameKey(process.env.ADMIN_USER ?? "admin")) return { error: "Esse nome é reservado." };
  if ((await db().list("users", { name_key: key }, "id")).length) return { error: "Já existe alguém com esse nome. Escolha na lista." };
  const ovrNum = ovrRaw ? Math.round(Number(ovrRaw)) : NaN;
  const ovr = Number.isFinite(ovrNum) ? Math.max(1, Math.min(99, ovrNum)) : null;

  const id = uid();
  await db().insert("users", {
    id, name, name_key: key, password_hash: "", photo: null, photo_v: null,
    height_cm: null, weight_kg: null, birth_year: null, training_per_week: null, cardio: null, strength: null,
    coordination: null, bio: null, blocked: false, created_at: new Date().toISOString(),
  });
  if (ovr != null && sportId) {
    await db().insert("user_sports", {
      id: uid(), user_id: id, sport_id: sportId, years: 0, level: 1, per_month: 0, competed: false, ovr_delta: 0, ovr_override: ovr,
    });
  }
  revalidatePath("/", "layout");
  // overall padrão de quem não preencheu nada, por esporte
  const s = await snapshot();
  const lite = { id, name, photo_v: null, height_cm: null, weight_kg: null, birth_year: null, training_per_week: null, cardio: null, strength: null, coordination: null, bio: null, blocked: false, created_at: "" };
  const ovrMap = Object.fromEntries(
    s.sports.filter((x) => x.active).map((sp) => [sp.id, sp.id === sportId && ovr != null ? ovr : ovrOf(s, lite, sp)]),
  );
  return { id, name, ovr: ovrMap };
}

export async function addGuest(_: FormState, fd: FormData): Promise<FormState> {
  const r = await createGuest(str(fd, "name"));
  if ("error" in r) return r;
  return { ok: `${r.name} foi pré-cadastrado. Já dá para escalar nos jogos.` };
}

export async function setOverride(userId: string, sportId: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const raw = str(fd, "ovr");
  const val = raw === "" ? null : Math.max(1, Math.min(99, Math.round(Number(raw))));
  if (raw !== "" && !Number.isFinite(val)) return { error: "Overall inválido." };
  const [ex] = await db().list<UserSport>("user_sports", { user_id: userId, sport_id: sportId });
  if (ex) await db().update("user_sports", { id: ex.id }, { ovr_override: val });
  else
    await db().insert("user_sports", {
      id: uid(), user_id: userId, sport_id: sportId, years: 0, level: 1, per_month: 0, competed: false, ovr_delta: 0, ovr_override: val,
    });
  done();
  return { ok: val == null ? "Overall voltou ao cálculo automático." : `Overall fixado em ${val}.` };
}

export async function resetDelta(userId: string, sportId: string) {
  await admin();
  await db().update("user_sports", { user_id: userId, sport_id: sportId }, { ovr_delta: 0 });
  done();
}

export async function toggleBlock(userId: string, blocked: boolean) {
  await admin();
  await db().update("users", { id: userId }, { blocked });
  done();
}

export async function resetPassword(userId: string): Promise<string> {
  await admin();
  const temp = randomBytes(4).toString("hex");
  await db().update("users", { id: userId }, { password_hash: await hashPassword(temp) });
  return temp;
}

export async function deleteUser(userId: string): Promise<ActionError> {
  await admin();
  const s = await snapshot();
  const live = s.sides.filter((x) => x.members.includes(userId)).map((x) => s.events.find((e) => e.id === x.event_id))
    .find((e) => e && (e.status === "open" || e.status === "draft"));
  if (live) return { error: `Essa pessoa está escalada em "${live.title}". Tire do jogo ou finalize antes de excluir.` };
  await db().remove("users", { id: userId });
  // JSON local não tem cascade
  const tickets = s.tickets.filter((t) => t.user_id === userId).map((t) => t.id);
  if (tickets.length) {
    await db().remove("legs", { ticket_id: tickets });
    await db().remove("tickets", { id: tickets });
  }
  await db().remove("user_sports", { user_id: userId });
  done("/admin/atletas");
}
