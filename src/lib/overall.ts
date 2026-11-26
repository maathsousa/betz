import type { AttrKey, Sport, User, UserSport } from "./types";

export const ATTRS: { key: AttrKey; label: string; long: string }[] = [
  { key: "VEL", label: "VEL", long: "Velocidade" },
  { key: "RES", label: "RES", long: "Resistência" },
  { key: "FOR", label: "FOR", long: "Força" },
  { key: "TEC", label: "TEC", long: "Técnica" },
  { key: "REF", label: "REF", long: "Reflexo" },
  { key: "EXP", label: "EXP", long: "Experiência" },
  { key: "ALT", label: "ALT", long: "Altura" },
];

const clamp = (v: number, lo = 30, hi = 99) => Math.round(Math.max(lo, Math.min(hi, v)));

/** Atributos físicos, iguais para todos os esportes. */
export function physical(u: Pick<User, "height_cm" | "weight_kg" | "birth_year" | "training_per_week" | "cardio" | "strength" | "coordination">) {
  const h = u.height_cm ?? 170;
  const w = u.weight_kg ?? 72;
  const age = u.birth_year ? new Date().getFullYear() - u.birth_year : 32;
  const train = Math.min(u.training_per_week ?? 1, 7);
  const cardio = u.cardio ?? 2;
  const strength = u.strength ?? 2;
  const coord = u.coordination ?? 3;
  const bmi = w / (h / 100) ** 2;
  const agePenalty = (from: number, k: number) => Math.max(0, age - from) * k;
  return {
    VEL: clamp(36 + cardio * 6 + train * 3 + strength * 2 - agePenalty(30, 0.8) - Math.max(0, bmi - 25) * 2),
    RES: clamp(34 + cardio * 9 + train * 3 - agePenalty(35, 0.6) - Math.abs(bmi - 23) * 1.2),
    FOR: clamp(34 + strength * 10 + train * 2 + Math.min(Math.max(w - 60, 0), 30) * 0.3),
    REF: clamp(38 + coord * 9 + train * 2 - agePenalty(35, 0.5)),
    ALT: clamp(30 + (h - 155) * 1.4),
  };
}

/** Atributos que dependem do esporte. */
export function sportAttrs(us?: Pick<UserSport, "years" | "level" | "per_month" | "competed"> | null) {
  const years = us?.years ?? 0;
  const level = us?.level ?? 1;
  const perMonth = Math.min(us?.per_month ?? 0, 30);
  const comp = us?.competed ? 1 : 0;
  return {
    TEC: clamp(28 + level * 10 + Math.min(years, 15) * 1.5 + perMonth * 0.8 + comp * 6),
    EXP: clamp(25 + Math.min(years, 20) * 3 + comp * 12 + perMonth * 0.5),
  };
}

export type AttrMap = Record<AttrKey, number>;

export function attributes(user: Parameters<typeof physical>[0], us?: UserSport | null): AttrMap {
  return { ...physical(user), ...sportAttrs(us) } as AttrMap;
}

/** Overall "do questionário", antes dos resultados. */
export function baseOverall(attrs: AttrMap, sport: Pick<Sport, "weights">) {
  let num = 0;
  let den = 0;
  for (const [k, w] of Object.entries(sport.weights)) {
    if (!w) continue;
    num += attrs[k as AttrKey] * w;
    den += w;
  }
  return clamp(den ? num / den : 50, 30, 99);
}

export function overall(user: Parameters<typeof physical>[0], sport: Sport, us?: UserSport | null) {
  if (us?.ovr_override != null) return clamp(us.ovr_override, 1, 99);
  return clamp(baseOverall(attributes(user, us), sport) + (us?.ovr_delta ?? 0), 1, 99);
}

/** Relatório do olheiro: frases montadas a partir dos atributos. */
export function scoutReport(name: string, attrs: AttrMap, sport: Sport): string {
  const relevant = (Object.keys(sport.weights) as AttrKey[]).filter((k) => (sport.weights[k] ?? 0) > 0);
  const sorted = [...relevant].sort((a, b) => attrs[b] - attrs[a]);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const first = name.split(" ")[0];
  const strong: Record<AttrKey, string> = {
    VEL: `${first} chega em tudo. A velocidade é a arma principal`,
    RES: `${first} não cansa: no fim do jogo ainda está inteiro`,
    FOR: `${first} joga na pancada e ganha nas divididas`,
    TEC: `${first} tem mão boa e resolve no detalhe técnico`,
    REF: `${first} tem reflexo de goleiro e devolve o que parecia perdido`,
    EXP: `${first} já viu de tudo. A rodagem pesa nos pontos decisivos`,
    ALT: `${first} joga lá em cima: a altura faz diferença na rede`,
  };
  const weak: Record<AttrKey, string> = {
    VEL: "a explosão nos primeiros passos ainda precisa melhorar",
    RES: "o fôlego pode faltar se o jogo esticar",
    FOR: "perde força quando o jogo fica físico",
    TEC: "a técnica ainda está em construção",
    REF: "sofre com bola rápida e reação curta",
    EXP: "ainda falta rodagem em jogo valendo",
    ALT: "a estatura cobra o preço perto da rede",
  };
  if (!best) return `${first} ainda não tem dados suficientes em ${sport.name}.`;
  if (best === worst) return `${strong[best]}.`;
  return `${strong[best]}. Ponto de atenção: ${weak[worst]}.`;
}

/**
 * Overall geral: mistura o condicionamento físico com os melhores esportes da pessoa.
 * Academia entra como um esporte qualquer, então quem só treina musculação também pontua.
 * - 40%: condicionamento (média de velocidade, resistência, força e reflexo)
 * - 60%: média dos 3 melhores overalls entre os esportes preenchidos ou jogados
 * - +1 por esporte a mais além do primeiro (até +4), premiando quem é versátil
 */
export function generalOverall(user: Parameters<typeof physical>[0], sportOvrs: number[]) {
  const p = physical(user);
  const fitness = (p.VEL + p.RES + p.FOR + p.REF) / 4;
  if (!sportOvrs.length) return { ovr: clamp(fitness * 0.9, 1, 99), fitness: Math.round(fitness), top: [] as number[], bonus: 0 };
  const top = [...sportOvrs].sort((a, b) => b - a).slice(0, 3);
  const avgTop = top.reduce((a, b) => a + b, 0) / top.length;
  const bonus = Math.min(4, sportOvrs.length - 1);
  return { ovr: clamp(0.4 * fitness + 0.6 * avgTop + bonus, 1, 99), fitness: Math.round(fitness), top, bonus };
}
