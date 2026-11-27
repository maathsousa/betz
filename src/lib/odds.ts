import type { EventResult, Format, Market, MarketKind, Scoring, Selection } from "./types";

/**
 * Motor de odds. A força de cada lado vem do overall (média do time).
 * Diferença de 25 pontos de overall ≈ chance de 10 para 1, no estilo Elo.
 */

export interface SideIn {
  id: string;
  label: string;
  ovr: number;
}

export interface SelOut {
  label: string;
  key: string;
  odd: number;
}

export interface MarketOut {
  kind: MarketKind;
  label: string;
  line: number | null;
  selections: SelOut[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function toOdd(p: number, margin: number) {
  if (p <= 0) return 50;
  return Math.min(50, Math.max(1.01, round2(1 / (p * margin))));
}

export const pDuel = (a: number, b: number) => 1 / (1 + Math.pow(10, (b - a) / 25));

const binom = (n: number, k: number) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

/** Chance de A vencer o placar exato k x j numa série melhor de n (k = sets pra vencer). */
const pSetScore = (q: number, k: number, j: number) => binom(k - 1 + j, j) * q ** k * (1 - q) ** j;

function matchProbFromSet(q: number, k: number) {
  let s = 0;
  for (let j = 0; j < k; j++) s += pSetScore(q, k, j);
  return s;
}

/** Acha a chance por set que dá a chance de vitória desejada na série. */
function setProb(p: number, k: number) {
  let lo = 0.0001;
  let hi = 0.9999;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (matchProbFromSet(mid, k) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const poisson = (l: number, k: number) => {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.exp(-l) * l ** k) / f;
};

/** Gerador pseudoaleatório com semente, para o pódio dar sempre o mesmo número. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildMarkets(
  sides: SideIn[],
  format: Format,
  scoring: Scoring,
  params: { best_of?: number; avg_goals?: number },
  margin: number,
): MarketOut[] {
  const out: MarketOut[] = [];
  if (format === "multi" || sides.length > 2) {
    const s = sides.map((x) => Math.pow(10, x.ovr / 25));
    const total = s.reduce((a, b) => a + b, 0);
    const pWin = s.map((x) => x / total);
    out.push({
      kind: "winner",
      label: "Vencedor",
      line: null,
      selections: sides.map((x, i) => ({ label: x.label, key: x.id, odd: toOdd(pWin[i], margin) })),
    });
    if (sides.length >= 4) {
      const top3 = new Array(sides.length).fill(0);
      const rand = rng(sides.length * 7919 + Math.round(total));
      const N = 20000;
      for (let n = 0; n < N; n++) {
        const pool = s.map((w, i) => ({ w, i }));
        for (let pos = 0; pos < 3; pos++) {
          const sum = pool.reduce((a, b) => a + b.w, 0);
          let r = rand() * sum;
          let idx = 0;
          while (r > pool[idx].w && idx < pool.length - 1) r -= pool[idx++].w;
          top3[pool[idx].i]++;
          pool.splice(idx, 1);
        }
      }
      out.push({
        kind: "podium",
        label: "Termina no pódio (top 3)",
        line: null,
        selections: sides.map((x, i) => ({ label: x.label, key: x.id, odd: toOdd(top3[i] / N, margin) })),
      });
    }
    if (sides.length >= 3 && sides.length <= 6) {
      const sel: SelOut[] = [];
      sides.forEach((a, i) =>
        sides.forEach((b, j) => {
          if (i === j) return;
          const p = pWin[i] * (pWin[j] / (1 - pWin[i]));
          sel.push({ label: `${a.label} 1º, ${b.label} 2º`, key: `${a.id}>${b.id}`, odd: toOdd(p, margin) });
        }),
      );
      sel.sort((x, y) => x.odd - y.odd);
      out.push({ kind: "forecast", label: "Dupla exata (1º e 2º)", line: null, selections: sel });
    }
    return out;
  }

  const [A, B] = sides;
  const p = pDuel(A.ovr, B.ovr);

  if (scoring === "goals") {
    const T = params.avg_goals ?? 3;
    const r = Math.pow(10, (A.ovr - B.ovr) / 50);
    const la = (T * r) / (1 + r);
    const lb = T / (1 + r);
    const M = 20;
    let pa = 0, pb = 0, pd = 0, pOver = 0;
    const line = Math.floor(T) + 0.5;
    const grid: number[][] = [];
    for (let i = 0; i <= M; i++) {
      grid[i] = [];
      for (let j = 0; j <= M; j++) {
        const v = poisson(la, i) * poisson(lb, j);
        grid[i][j] = v;
        if (i > j) pa += v;
        else if (j > i) pb += v;
        else pd += v;
        if (i + j > line) pOver += v;
      }
    }
    if (format === "duel_draw") {
      out.push({
        kind: "winner", label: "Resultado final", line: null,
        selections: [
          { label: A.label, key: A.id, odd: toOdd(pa, margin) },
          { label: "Empate", key: "draw", odd: toOdd(pd, margin) },
          { label: B.label, key: B.id, odd: toOdd(pb, margin) },
        ],
      });
    } else {
      out.push({
        kind: "winner", label: "Vencedor", line: null,
        selections: [
          { label: A.label, key: A.id, odd: toOdd(pa / (pa + pb), margin) },
          { label: B.label, key: B.id, odd: toOdd(pb / (pa + pb), margin) },
        ],
      });
    }
    const maxG = T > 4 ? 4 : 3;
    const exact: SelOut[] = [];
    let covered = 0;
    for (let i = 0; i <= maxG; i++)
      for (let j = 0; j <= maxG; j++) {
        if (format !== "duel_draw" && i === j) continue;
        covered += grid[i][j];
        exact.push({ label: `${i} x ${j}`, key: `${i}-${j}`, odd: toOdd(grid[i][j], margin) });
      }
    const rest = format === "duel_draw" ? 1 - covered : pa + pb - covered;
    exact.push({ label: "Outro placar", key: "other", odd: toOdd(rest, margin) });
    out.push({ kind: "exact", label: "Placar exato", line: null, selections: exact });
    out.push({
      kind: "total", label: `Total de gols (linha ${String(line).replace(".", ",")})`, line,
      selections: [
        { label: `Mais de ${String(line).replace(".", ",")}`, key: "over", odd: toOdd(pOver, margin) },
        { label: `Menos de ${String(line).replace(".", ",")}`, key: "under", odd: toOdd(1 - pOver, margin) },
      ],
    });
    return out;
  }

  if (scoring === "sets") {
    const n = Math.max(1, params.best_of ?? 3);
    const k = Math.ceil(n / 2);
    const q = setProb(p, k);
    out.push({
      kind: "winner", label: "Vencedor", line: null,
      selections: [
        { label: A.label, key: A.id, odd: toOdd(p, margin) },
        { label: B.label, key: B.id, odd: toOdd(1 - p, margin) },
      ],
    });
    if (n > 1) {
      const exact: SelOut[] = [];
      for (let j = 0; j < k; j++) exact.push({ label: `${A.label} ${k} x ${j}`, key: `${k}-${j}`, odd: toOdd(pSetScore(q, k, j), margin) });
      for (let j = k - 1; j >= 0; j--) exact.push({ label: `${B.label} ${k} x ${j}`, key: `${j}-${k}`, odd: toOdd(pSetScore(1 - q, k, j), margin) });
      out.push({ kind: "exact", label: "Placar exato em sets", line: null, selections: exact });
      const pDecider = pSetScore(q, k, k - 1) + pSetScore(1 - q, k, k - 1);
      out.push({
        kind: "decider", label: "Vai para o set decisivo?", line: n,
        selections: [
          { label: "Sim", key: "yes", odd: toOdd(pDecider, margin) },
          { label: "Não", key: "no", odd: toOdd(1 - pDecider, margin) },
        ],
      });
    }
    return out;
  }

  // Só vencedor
  if (format === "duel_draw") {
    const d = 0.26 * (1 - Math.abs(2 * p - 1));
    out.push({
      kind: "winner", label: "Resultado final", line: null,
      selections: [
        { label: A.label, key: A.id, odd: toOdd(p * (1 - d), margin) },
        { label: "Empate", key: "draw", odd: toOdd(d, margin) },
        { label: B.label, key: B.id, odd: toOdd((1 - p) * (1 - d), margin) },
      ],
    });
  } else {
    out.push({
      kind: "winner", label: "Vencedor", line: null,
      selections: [
        { label: A.label, key: A.id, odd: toOdd(p, margin) },
        { label: B.label, key: B.id, odd: toOdd(1 - p, margin) },
      ],
    });
  }
  return out;
}

/** Decide se uma seleção ganhou, dado o resultado lançado pelo admin. */
export function outcomeFor(
  market: Pick<Market, "kind" | "line">,
  sel: Pick<Selection, "key">,
  allKeys: string[],
  result: EventResult,
  sideIds: string[],
): "won" | "lost" {
  const win = (b: boolean) => (b ? "won" : "lost");
  if (result.type === "order") {
    const o = result.order;
    switch (market.kind) {
      case "winner": return win(o[0] === sel.key);
      case "podium": { const i = o.indexOf(sel.key); return win(i >= 0 && i < 3); }
      case "forecast": return win(`${o[0]}>${o[1]}` === sel.key);
      case "top5": { const i = o.indexOf(sel.key); return win(i >= 0 && i < 5); }
      case "last": return win(o[o.length - 1] === sel.key);
      case "duel": {
        // quem chega na frente entre os dois; quem não aparece na ordem conta como atrás
        const pos = (k: string) => (o.includes(k) ? o.indexOf(k) : Infinity);
        const best = Math.min(...allKeys.map(pos));
        return win(pos(sel.key) === best);
      }
      default: return "lost";
    }
  }
  if (result.type === "winner") {
    return win(market.kind === "winner" && result.winner === sel.key);
  }
  const { a, b } = result;
  switch (market.kind) {
    case "winner": {
      const w = a > b ? sideIds[0] : b > a ? sideIds[1] : "draw";
      return win(w === sel.key);
    }
    case "exact": {
      const key = `${a}-${b}`;
      if (sel.key === "other") return win(!allKeys.includes(key));
      return win(sel.key === key);
    }
    case "total": return win(sel.key === "over" ? a + b > (market.line ?? 0) : a + b < (market.line ?? 0));
    case "decider": return win((a + b === market.line) === (sel.key === "yes"));
    default: return "lost";
  }
}

/* ------------------------- bolão ------------------------- */

export type Outcome = "won" | "lost" | "void" | null;

/**
 * Pontos de um palpite, a partir da chance de acontecer (que vem do overall).
 * 10 dividido pela raiz da chance: a zebra vale mais, mas sem decidir o bolão sozinha.
 * Favorito com 90% vale 11; meio a meio vale 14; zebra com 10% vale 32; com 2%, 71.
 * Fica entre 10 e 75.
 */
export function toPoints(p: number) {
  if (!(p > 0)) return 75;
  return Math.max(10, Math.min(75, Math.round(10 / Math.sqrt(p))));
}

/** Converte as odds justas do motor (margem 1) em pontos. */
export const oddToPoints = (fairOdd: number) => toPoints(1 / fairOdd);

/** Divisão do pote: 80% para o 1º, 15% para o 2º e 5% de consolação para o último. */
export const PRIZES = { first: 0.8, second: 0.15, last: 0.05 } as const;

export interface BolaoEntry {
  id: string;
  stake: number;
  score: number;
}

export type Place = "first" | "second" | "last" | null;

export interface BolaoResult {
  status: "won" | "lost" | "void";
  payout: number;
  /** Posição na classificação (empatados dividem a mesma). */
  pos: number;
  place: Place;
}

/**
 * Regras do bolão, aplicadas a um jogo:
 * - O pote é a soma das entradas. 1º leva 80%, 2º leva 15%, o último leva 5% (consolação).
 * - Empatados ocupam as posições juntos e dividem igualmente a soma dos prêmios dessas posições.
 * - 1º e 2º só vão para quem fez ponto. Se o 2º lugar tiver 0 ponto, os 15% vão para o 1º.
 * - Ninguém fez ponto, ou só uma pessoa jogou: todo mundo recebe a entrada de volta.
 * - Com 2 pessoas, o 2º também é o último e leva 15% + 5%.
 */
export function bolaoSplit(entries: BolaoEntry[]): Map<string, BolaoResult> {
  const out = new Map<string, BolaoResult>();
  const n = entries.length;
  if (n <= 1 || entries.every((e) => e.score <= 0)) {
    for (const e of entries) out.set(e.id, { status: "void", payout: e.stake, pos: 1, place: null });
    return out;
  }
  const pot = entries.reduce((a, e) => a + e.stake, 0);
  const sorted = [...entries].sort((a, b) => b.score - a.score);

  // porcentagem de cada posição (índice 0 = 1º lugar)
  const pct = new Array(n).fill(0);
  pct[0] += PRIZES.first;
  if (sorted[1].score > 0) pct[1] += PRIZES.second;
  else pct[0] += PRIZES.second;
  pct[n - 1] += PRIZES.last;

  // grupos de empate
  const groups: BolaoEntry[][] = [];
  for (const e of sorted) {
    const g = groups[groups.length - 1];
    if (g && g[0].score === e.score) g.push(e);
    else groups.push([e]);
  }
  let idx = 0;
  let paid = 0;
  const payouts: { e: BolaoEntry; v: number; pos: number; place: Place }[] = [];
  for (const g of groups) {
    const share = pct.slice(idx, idx + g.length).reduce((a, b) => a + b, 0);
    const each = Math.floor(((pot * share) / g.length) * 100) / 100;
    const place: Place =
      idx === 0 ? "first" : idx === 1 && g[0].score > 0 ? "second" : idx + g.length === n ? "last" : null;
    for (const e of g) {
      payouts.push({ e, v: each, pos: idx + 1, place: each > 0 ? place : null });
      paid += each;
    }
    idx += g.length;
  }
  // centavos que sobraram do arredondamento vão para o 1º
  const rest = Math.round((pot - paid) * 100) / 100;
  if (rest > 0) payouts[0].v = Math.round((payouts[0].v + rest) * 100) / 100;
  for (const p of payouts) out.set(p.e.id, { status: p.v > 0 ? "won" : "lost", payout: p.v, pos: p.pos, place: p.place });
  return out;
}

/* ------------------------- perguntas prontas de corrida ------------------------- */

/**
 * Simula a chegada várias vezes (força de cada um vem do overall) e conta quantas vezes
 * cada competidor termina no top 5 e em último.
 */
function simulateRace(sides: SideIn[]) {
  const s = sides.map((x) => Math.pow(10, x.ovr / 25));
  const top5 = new Array(sides.length).fill(0);
  const last = new Array(sides.length).fill(0);
  const rand = rng(sides.length * 104729 + Math.round(s.reduce((a, b) => a + b, 0)));
  const N = 20000;
  for (let n = 0; n < N; n++) {
    const pool = s.map((w, i) => ({ w, i }));
    let pos = 0;
    while (pool.length) {
      const sum = pool.reduce((a, b) => a + b.w, 0);
      let r = rand() * sum;
      let idx = 0;
      while (r > pool[idx].w && idx < pool.length - 1) r -= pool[idx++].w;
      const pick = pool.splice(idx, 1)[0];
      if (pos < 5) top5[pick.i]++;
      if (!pool.length) last[pick.i]++;
      pos++;
    }
  }
  return { top5: top5.map((x) => x / N), last: last.map((x) => x / N) };
}

export type RaceTemplate = "top5" | "last" | "duel";

/** Monta uma pergunta pronta de corrida, com os pontos já calculados pelo overall. */
export function raceMarket(kind: RaceTemplate, sides: SideIn[], pair?: [string, string]) {
  if (kind === "duel") {
    const [a, b] = (pair ?? []).map((id) => sides.find((x) => x.id === id));
    if (!a || !b || a.id === b.id) return null;
    // chance de A chegar antes de B, na mesma conta da corrida inteira
    const sa = Math.pow(10, a.ovr / 25);
    const sb = Math.pow(10, b.ovr / 25);
    const pa = sa / (sa + sb);
    return {
      kind, label: `Duelo: ${a.label} x ${b.label}, quem chega na frente?`,
      selections: [
        { label: a.label, key: a.id, points: toPoints(pa) },
        { label: b.label, key: b.id, points: toPoints(1 - pa) },
      ],
    };
  }
  const sim = simulateRace(sides);
  const p = kind === "top5" ? sim.top5 : sim.last;
  return {
    kind,
    label: kind === "top5" ? "Termina no top 5" : "Lanterna: quem chega por último",
    selections: sides.map((x, i) => ({ label: x.label, key: x.id, points: toPoints(p[i]) })),
  };
}
