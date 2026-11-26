import "server-only";
import { cache } from "react";
import { db, uid } from "./db";
import { DEFAULT_SETTINGS, DEFAULT_SPORTS, LATE_SPORTS } from "./defaults";
import { attributes, generalOverall, overall, scoutReport } from "./overall";
import { adjustByVolume, buildMarkets, maxPrize, outcomeFor, pDuel, splitPool, type Outcome, type SideIn } from "./odds";
import type {
  EventResult, EventRow, Leg, Market, PublicUser, Selection, Settings, Side, Sport, Ticket, User, UserSport,
} from "./types";

const USER_COLS =
  "id,name,photo_v,height_cm,weight_kg,birth_year,training_per_week,cardio,strength,coordination,bio,blocked,created_at";

export type LiteUser = Omit<PublicUser, "photo">;

const seedState = globalThis as unknown as { __betzSeed2?: Promise<void> };

/** Cria esportes novos do padrão (ex.: Academia) em bancos que já existiam. */
async function addLateSports() {
  const existing = await db().list<Sport>("sports");
  const missing = DEFAULT_SPORTS.filter((x) => LATE_SPORTS.includes(x.icon) && !existing.some((e) => e.icon === x.icon));
  if (missing.length) await db().insert("sports", missing.map((x) => ({ ...x, id: uid(), sort: existing.length + 1 })));
}

export function ensureSeeded() {
  seedState.__betzSeed2 ??= (async () => {
    const s = await db().list<Settings>("settings", { id: 1 });
    if (s.length) return addLateSports();
    try {
      // a chave primária de settings impede seed duplo entre instâncias no Supabase
      await db().insert("settings", { ...DEFAULT_SETTINGS });
    } catch {
      return;
    }
    const existing = await db().list<Sport>("sports");
    if (!existing.length) await db().insert("sports", DEFAULT_SPORTS.map((x) => ({ ...x, id: uid() })));
  })().catch((e) => {
    seedState.__betzSeed2 = undefined;
    throw e;
  });
  return seedState.__betzSeed2;
}

/** Fotografia do banco inteiro para uma requisição. Escala de escritório: cabe tranquilo. */
export const snapshot = cache(async () => {
  await ensureSeeded();
  const d = db();
  const [settings, users, sports, userSports, events, sides, markets, selections, tickets, legs, guests] = await Promise.all([
    d.list<Settings>("settings", { id: 1 }),
    d.list<LiteUser>("users", undefined, USER_COLS),
    d.list<Sport>("sports"),
    d.list<UserSport>("user_sports"),
    d.list<EventRow>("events"),
    d.list<Side>("sides"),
    d.list<Market>("markets"),
    d.list<Selection>("selections"),
    d.list<Ticket>("tickets"),
    d.list<Leg>("legs"),
    // pré-cadastro: criado pelo admin, ainda sem senha
    d.list<{ id: string }>("users", { password_hash: "" }, "id"),
  ]);
  const num = <T extends object>(rows: T[], keys: (keyof T)[]) =>
    rows.map((r) => {
      const o = { ...r } as Record<string, unknown>;
      for (const k of keys) if (o[k as string] != null) o[k as string] = Number(o[k as string]);
      return o as T;
    });
  return {
    settings: num(settings, ["min_stake", "max_stake", "margin"])[0] ?? DEFAULT_SETTINGS,
    users,
    sports: [...sports].sort((a, b) => a.sort - b.sort),
    userSports,
    events: num(events, ["max_stake"]),
    sides: [...sides].sort((a, b) => a.position - b.position),
    markets: [...markets].sort((a, b) => a.sort - b.sort),
    selections: num(selections, ["base_odd", "odd"]).sort((a, b) => a.sort - b.sort),
    tickets: num(tickets, ["stake", "odd", "payout"]),
    legs: num(legs, ["odd"]),
    guests: new Set(guests.map((g) => g.id)),
  };
});

export type Snap = Awaited<ReturnType<typeof snapshot>>;

export function usOf(s: Snap, userId: string, sportId: string) {
  return s.userSports.find((x) => x.user_id === userId && x.sport_id === sportId) ?? null;
}

export function ovrOf(s: Snap, user: LiteUser, sport: Sport) {
  return overall(user, sport, usOf(s, user.id, sport.id));
}

export function sideOvr(s: Snap, side: Side, sport: Sport) {
  const members = side.members.map((id) => s.users.find((u) => u.id === id)).filter(Boolean) as LiteUser[];
  if (!members.length) return 50;
  return Math.round(members.reduce((a, u) => a + ovrOf(s, u, sport), 0) / members.length);
}

export function athleteCard(s: Snap, user: LiteUser, sport: Sport) {
  const us = usOf(s, user.id, sport.id);
  const attrs = attributes(user, us);
  return { ovr: overall(user, sport, us), attrs, report: scoutReport(user.name, attrs, sport), us };
}

/** Overall geral: condicionamento + melhores esportes (academia conta como esporte). */
export function generalOf(s: Snap, user: LiteUser) {
  const sports = s.sports.filter((x) => x.active);
  const played = sports.filter((sp) => usOf(s, user.id, sp.id));
  const g = generalOverall(user, played.map((sp) => ovrOf(s, user, sp)));
  return { ...g, sports: played.length };
}

/* ------------------------- estatísticas ------------------------- */

export interface Record_ { w: number; l: number; d: number; streak: number; history: ("V" | "D" | "E")[] }

export function athleteRecord(s: Snap, userId: string, sportId?: string): Record_ {
  const evs = s.events
    .filter((e) => e.status === "settled" && e.result && (!sportId || e.sport_id === sportId))
    .sort((a, b) => (a.settled_at ?? "").localeCompare(b.settled_at ?? ""));
  const rec: Record_ = { w: 0, l: 0, d: 0, streak: 0, history: [] };
  for (const e of evs) {
    const sides = s.sides.filter((x) => x.event_id === e.id);
    const mine = sides.find((x) => x.members.includes(userId));
    if (!mine) continue;
    const r = e.result as EventResult;
    let res: "V" | "D" | "E";
    if (r.type === "order") res = r.order[0] === mine.id ? "V" : "D";
    else if (r.type === "winner") res = r.winner === "draw" ? "E" : r.winner === mine.id ? "V" : "D";
    else {
      const idx = sides.indexOf(mine);
      const my = idx === 0 ? r.a : r.b;
      const their = idx === 0 ? r.b : r.a;
      res = my > their ? "V" : my < their ? "D" : "E";
    }
    rec.history.push(res);
    if (res === "V") rec.w++;
    else if (res === "D") rec.l++;
    else rec.d++;
  }
  for (let i = rec.history.length - 1; i >= 0 && rec.history[i] === "V"; i--) rec.streak++;
  return rec;
}

export interface BetStats { staked: number; returned: number; profit: number; hits: number; settled: number; best: number; open: number }

export function betStats(s: Snap, userId: string): BetStats {
  const mine = s.tickets.filter((t) => t.user_id === userId);
  const st: BetStats = { staked: 0, returned: 0, profit: 0, hits: 0, settled: 0, best: 0, open: 0 };
  for (const t of mine) {
    if (t.status === "pending") { st.open++; continue; }
    if (t.status === "void") continue;
    st.settled++;
    st.staked += t.stake;
    if (t.status === "won") {
      st.hits++;
      st.returned += t.payout;
      st.best = Math.max(st.best, t.payout - t.stake);
    }
  }
  st.profit = st.returned - st.staked;
  return st;
}

export interface Badge { id: string; name: string; hint: string }

export function badges(s: Snap, user: LiteUser): Badge[] {
  const out: Badge[] = [];
  const tickets = s.tickets.filter((t) => t.user_id === user.id);
  const legIds = new Set(tickets.map((t) => t.id));
  const legs = s.legs.filter((l) => legIds.has(l.ticket_id));
  const selKind = (selId: string) => {
    const sel = s.selections.find((x) => x.id === selId);
    return s.markets.find((m) => m.id === sel?.market_id)?.kind;
  };
  if (legs.some((l) => l.outcome === "won" && l.odd >= 4)) out.push({ id: "zebra", name: "Zebra", hint: "Acertou uma odd de 4,00 ou mais" });
  if (legs.some((l) => l.outcome === "won" && selKind(l.selection_id) === "exact")) out.push({ id: "mosca", name: "Na mosca", hint: "Cravou um placar exato" });
  if (tickets.some((t) => t.status === "won" && s.legs.filter((l) => l.ticket_id === t.id).length >= 3))
    out.push({ id: "multipla", name: "Combinada de ouro", hint: "Ganhou uma combinada com 3 seleções ou mais" });
  const rec = athleteRecord(s, user.id);
  if (rec.streak >= 3) out.push({ id: "embalado", name: "Embalado", hint: `${rec.streak} vitórias seguidas em quadra` });
  if (s.sports.some((sp) => sp.active && ovrOf(s, user, sp) >= 85)) out.push({ id: "lenda", name: "Lenda", hint: "Overall 85+ em algum esporte" });
  if (rec.w + rec.l + rec.d === 0 && tickets.length === 0) out.push({ id: "estreante", name: "Estreante", hint: "Ainda não entrou em quadra nem apostou" });
  return out;
}

/* ------------------------- eventos ------------------------- */

export function eventView(s: Snap, e: EventRow) {
  const sport = s.sports.find((x) => x.id === e.sport_id)!;
  const sides = s.sides.filter((x) => x.event_id === e.id).map((side) => ({
    ...side,
    ovr: sport ? sideOvr(s, side, sport) : 50,
    people: side.members.map((id) => s.users.find((u) => u.id === id)).filter(Boolean) as LiteUser[],
  }));
  const markets = s.markets
    .filter((m) => m.event_id === e.id)
    .map((m) => ({ ...m, selections: s.selections.filter((x) => x.market_id === m.id) }));
  const bets = eventTickets(s, e.id).map(({ ticket, legs }) => ({
    ticket,
    legs,
    user: s.users.find((x) => x.id === ticket.user_id),
    prize: ticket.status === "pending" ? ticketPrize(s, ticket) : ticket.payout,
  }));
  bets.sort((a, b) => b.ticket.created_at.localeCompare(a.ticket.created_at));
  const pool = bets.reduce((a, b) => a + b.ticket.stake, 0);
  const isOpen = e.status === "open" && new Date(e.closes_at).getTime() > Date.now();
  return { event: e, sport, sides, markets, bets, pool, isOpen };
}

export type EventView = ReturnType<typeof eventView>;

/* ------------------------- pote ------------------------- */

/** Bilhetes de um jogo, cada um com as seleções que fez nele. */
export function eventTickets(s: Snap, eventId: string) {
  const legs = s.legs.filter((l) => l.event_id === eventId);
  const ids = [...new Set(legs.map((l) => l.ticket_id))];
  return ids
    .map((id) => ({ ticket: s.tickets.find((t) => t.id === id), legs: legs.filter((l) => l.ticket_id === id) }))
    .filter((x): x is { ticket: Ticket; legs: Leg[] } => !!x.ticket);
}

export const poolOf = (s: Snap, eventId: string) => eventTickets(s, eventId).reduce((a, x) => a + x.ticket.stake, 0);

/**
 * Prêmio máximo de um conjunto de escolhas: pote x (valor x odd) dividido pelo peso de
 * quem certamente acerta junto. `extraStake` soma ao pote um bilhete que ainda vai ser feito.
 */
export function prizeFor(s: Snap, eventId: string, selectionIds: string[], stake: number, odd: number, opts: { extraStake?: number; exclude?: string } = {}) {
  const mine = new Set(selectionIds);
  const all = eventTickets(s, eventId).filter((x) => x.ticket.id !== opts.exclude && x.ticket.status === "pending");
  const sure = all
    .filter((x) => x.legs.every((l) => mine.has(l.selection_id)))
    .reduce((a, x) => a + x.ticket.stake * x.ticket.odd, 0);
  return maxPrize(poolOf(s, eventId) + (opts.extraStake ?? 0), stake, odd, sure);
}

export function ticketPrize(s: Snap, t: Ticket) {
  const legs = s.legs.filter((l) => l.ticket_id === t.id);
  if (!legs.length) return 0;
  return prizeFor(s, legs[0].event_id, legs.map((l) => l.selection_id), t.stake, t.odd, { exclude: t.id });
}

/** Gera mercados e odds para um evento a partir dos overalls atuais. */
export async function generateMarkets(eventId: string) {
  const s = await snapshot();
  const e = s.events.find((x) => x.id === eventId);
  if (!e) throw new Error("Evento não encontrado");
  const sport = s.sports.find((x) => x.id === e.sport_id)!;
  const sides: SideIn[] = s.sides
    .filter((x) => x.event_id === e.id)
    .map((x) => ({ id: x.id, label: x.label, ovr: sideOvr(s, x, sport) }));
  const params = { ...sport.params, ...e.params };
  const built = buildMarkets(sides, sport.format, sport.scoring, params, s.settings.margin);
  // mercados criados pelo admin ficam; os automáticos são refeitos
  const old = s.markets.filter((m) => m.event_id === e.id && m.kind !== "custom").map((m) => m.id);
  if (old.length) {
    await db().remove("selections", { market_id: old });
    await db().remove("markets", { id: old });
  }
  const marketRows: Market[] = [];
  const selRows: Selection[] = [];
  built.forEach((m, i) => {
    const mid = uid();
    marketRows.push({ id: mid, event_id: e.id, kind: m.kind, label: m.label, line: m.line, sort: i });
    m.selections.forEach((sel, j) =>
      selRows.push({
        id: uid(), market_id: mid, event_id: e.id, label: sel.label, key: sel.key,
        base_odd: sel.odd, odd: sel.odd, outcome: null, sort: j,
      }),
    );
  });
  if (marketRows.length) await db().insert("markets", marketRows as unknown as Record<string, unknown>[]);
  if (selRows.length) await db().insert("selections", selRows as unknown as Record<string, unknown>[]);
}

/** Recalcula as odds de um mercado pelo volume apostado. */
export async function rebalanceMarkets(marketIds: string[]) {
  const d = db();
  for (const mid of marketIds) {
    const sels = (await d.list<Selection>("selections", { market_id: mid })).map((x) => ({ ...x, base_odd: Number(x.base_odd) }));
    const selIds = sels.map((x) => x.id);
    const legs = await d.list<Leg>("legs", { selection_id: selIds });
    const tickets = await d.list<Ticket>("tickets", { id: [...new Set(legs.map((l) => l.ticket_id))] });
    const stake = new Map<string, number>();
    for (const l of legs) {
      const t = tickets.find((x) => x.id === l.ticket_id);
      if (t) stake.set(l.selection_id, (stake.get(l.selection_id) ?? 0) + Number(t.stake));
    }
    const next = adjustByVolume(sels, stake, legs.length);
    for (const sel of sels) {
      const o = next.get(sel.id)!;
      if (o !== Number(sel.odd)) await d.update("selections", { id: sel.id }, { odd: o });
    }
  }
}

/** Divide o pote do jogo entre os bilhetes que acertaram e grava o resultado de cada um. */
async function payPool(s: Snap, eventId: string, outcomeOf: (selectionId: string) => Outcome) {
  const list = eventTickets(s, eventId).filter((x) => x.ticket.status === "pending");
  const split = splitPool(
    list.map(({ ticket, legs }) => ({
      id: ticket.id,
      stake: ticket.stake,
      legs: legs.map((l) => ({ odd: l.odd, outcome: outcomeOf(l.selection_id) })),
    })),
  );
  for (const [id, r] of split) await db().update("tickets", { id }, r);
}

export async function settleEvent(eventId: string, result: EventResult) {
  const s = await snapshot();
  const d = db();
  const e = s.events.find((x) => x.id === eventId);
  if (!e || (e.status !== "open" && e.status !== "draft")) throw new Error("Este evento não pode ser finalizado.");
  const sport = s.sports.find((x) => x.id === e.sport_id)!;
  const sides = s.sides.filter((x) => x.event_id === e.id);
  const sideIds = sides.map((x) => x.id);
  const markets = s.markets.filter((m) => m.event_id === e.id);

  // 1. Resultado de cada seleção
  const outcomes = new Map<string, Outcome>();
  for (const m of markets) {
    const sels = s.selections.filter((x) => x.market_id === m.id);
    const keys = sels.map((x) => x.key);
    for (const sel of sels) {
      let outcome: Outcome;
      if (m.kind === "custom") {
        const pick = result.custom?.[m.id];
        outcome = !pick || pick === "void" ? "void" : pick === sel.id ? "won" : "lost";
      } else outcome = outcomeFor(m, sel, keys, result, sideIds);
      outcomes.set(sel.id, outcome);
      await d.update("selections", { id: sel.id }, { outcome });
      await d.update("legs", { selection_id: sel.id }, { outcome });
    }
  }
  await d.update("events", { id: e.id }, { status: "settled", result, settled_at: new Date().toISOString() });

  // 2. Divide o pote entre quem acertou
  await payPool(s, e.id, (id) => outcomes.get(id) ?? "void");

  // 3. Overall evolui com o resultado
  const deltas = new Map<string, number>();
  const add = (side: Side, delta: number) => side.members.forEach((m) => deltas.set(m, (deltas.get(m) ?? 0) + delta));
  const ovr = new Map(sides.map((x) => [x.id, sideOvr(s, x, sport)]));
  if (sides.length === 2 && result.type !== "order") {
    const [A, B] = sides;
    const pA = pDuel(ovr.get(A.id)!, ovr.get(B.id)!);
    let winner: string;
    if (result.type === "winner") winner = result.winner;
    else winner = result.a > result.b ? A.id : result.b > result.a ? B.id : "draw";
    if (winner === "draw") {
      if (Math.abs(ovr.get(A.id)! - ovr.get(B.id)!) > 5) {
        const fav = pA > 0.5 ? A : B;
        add(fav, -1);
        add(fav === A ? B : A, 1);
      }
    } else {
      const pW = winner === A.id ? pA : 1 - pA;
      const k = Math.min(3, Math.max(1, Math.round(4 * (1 - pW))));
      add(winner === A.id ? A : B, k);
      add(winner === A.id ? B : A, -k);
    }
  } else if (result.type === "order") {
    const expected = [...sides].sort((a, b) => ovr.get(b.id)! - ovr.get(a.id)!).map((x) => x.id);
    result.order.forEach((sid, actual) => {
      const side = sides.find((x) => x.id === sid);
      if (!side) return;
      const delta = Math.max(-3, Math.min(3, Math.round(((expected.indexOf(sid) - actual) * 4) / sides.length)));
      if (delta) add(side, delta);
    });
  }
  for (const [userId, delta] of deltas) {
    const us = usOf(s, userId, sport.id);
    if (us) await d.update("user_sports", { id: us.id }, { ovr_delta: us.ovr_delta + delta });
    else
      await d.insert("user_sports", {
        id: uid(), user_id: userId, sport_id: sport.id, years: 0, level: 1, per_month: 0, competed: false, ovr_delta: delta, ovr_override: null,
      });
  }
}

export async function cancelEvent(eventId: string) {
  const s = await snapshot();
  const d = db();
  const e = s.events.find((x) => x.id === eventId);
  if (!e || e.status === "settled" || e.status === "cancelled") throw new Error("Este evento não pode ser cancelado.");
  await d.update("selections", { event_id: e.id }, { outcome: "void" });
  await d.update("legs", { event_id: e.id }, { outcome: "void" });
  await d.update("events", { id: e.id }, { status: "cancelled", settled_at: new Date().toISOString() });
  await payPool(s, e.id, () => "void");
}

export async function getUserFull(id: string) {
  const [u] = await db().list<User>("users", { id });
  return u ?? null;
}
