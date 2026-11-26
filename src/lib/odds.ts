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

/** Ajuste pelo volume: o lado mais apostado paga um pouco menos (até ±15%). */
export function adjustByVolume(sels: Pick<Selection, "id" | "base_odd">[], stakeBySel: Map<string, number>, betCount: number) {
  const result = new Map<string, number>();
  const total = sels.reduce((a, s) => a + (stakeBySel.get(s.id) ?? 0), 0);
  const implied = sels.map((s) => 1 / s.base_odd);
  const impliedSum = implied.reduce((a, b) => a + b, 0);
  sels.forEach((s, i) => {
    if (betCount < 3 || total <= 0) return result.set(s.id, s.base_odd);
    const share = (stakeBySel.get(s.id) ?? 0) / total;
    const fair = implied[i] / impliedSum;
    const factor = Math.max(0.85, Math.min(1.15, 1 - 0.6 * (share - fair)));
    result.set(s.id, Math.max(1.01, round2(s.base_odd * factor)));
  });
  return result;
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

/* ------------------------- pote ------------------------- */

export type Outcome = "won" | "lost" | "void" | null;

export interface PoolTicket {
  id: string;
  stake: number;
  legs: { odd: number; outcome: Outcome }[];
}

/** Peso de um bilhete no rateio: valor apostado x odd das seleções que acertaram. */
export const ticketWeight = (stake: number, legs: { odd: number; outcome: Outcome }[]) =>
  stake * legs.reduce((a, l) => a * (l.outcome === "won" ? l.odd : 1), 1);

/**
 * Rateio do pote de um jogo. Tudo o que foi apostado no jogo vira um pote só, e ele é
 * dividido entre os bilhetes que acertaram, na proporção valor x odd. Nunca sai mais do
 * que entrou. Se ninguém acertar, todo mundo recebe o valor de volta.
 */
export function splitPool(tickets: PoolTicket[]) {
  const out = new Map<string, { status: "won" | "lost" | "void"; payout: number }>();
  const live: PoolTicket[] = [];
  for (const t of tickets) {
    // tudo anulado: devolve e tira do pote
    if (t.legs.every((l) => l.outcome === "void")) out.set(t.id, { status: "void", payout: t.stake });
    else live.push(t);
  }
  const pot = live.reduce((a, t) => a + t.stake, 0);
  const winners = live.filter((t) => !t.legs.some((l) => l.outcome === "lost") && t.legs.some((l) => l.outcome === "won"));
  const W = winners.reduce((a, t) => a + ticketWeight(t.stake, t.legs), 0);
  for (const t of live) {
    if (!winners.length || W <= 0) out.set(t.id, { status: "void", payout: t.stake });
    else if (winners.includes(t)) out.set(t.id, { status: "won", payout: round2((pot * ticketWeight(t.stake, t.legs)) / W) });
    else out.set(t.id, { status: "lost", payout: 0 });
  }
  return out;
}

/**
 * Prêmio máximo hoje: o que o bilhete leva se acertar e só dividir com quem
 * certamente acerta junto (bilhetes cujas escolhas estão todas dentro das dele).
 */
export function maxPrize(pot: number, stake: number, odd: number, sureWeights: number) {
  const w = stake * odd;
  if (w <= 0) return 0;
  return round2((pot * w) / (w + sureWeights));
}
