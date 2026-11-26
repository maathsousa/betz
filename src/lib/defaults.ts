import type { Settings, Sport } from "./types";

type SeedSport = Omit<Sport, "id">;

export const DEFAULT_SPORTS: SeedSport[] = [
  {
    name: "Futebol", icon: "futebol", color: "#22C55E", format: "duel_draw", scoring: "goals",
    params: { avg_goals: 5 }, weights: { VEL: 3, RES: 3, FOR: 1, TEC: 3, REF: 1, EXP: 2 }, active: true, sort: 1,
  },
  {
    name: "Vôlei", icon: "volei", color: "#F5A623", format: "duel", scoring: "sets",
    params: { best_of: 3 }, weights: { VEL: 1, RES: 1, FOR: 2, TEC: 3, REF: 2, EXP: 2, ALT: 3 }, active: true, sort: 2,
  },
  {
    name: "Ping pong", icon: "pingpong", color: "#FF4D5E", format: "duel", scoring: "sets",
    params: { best_of: 3 }, weights: { VEL: 1, RES: 0.5, TEC: 3, REF: 4, EXP: 2 }, active: true, sort: 3,
  },
  {
    name: "Futevôlei", icon: "futevolei", color: "#FF7A2F", format: "duel", scoring: "sets",
    params: { best_of: 3 }, weights: { VEL: 2, RES: 2, FOR: 1, TEC: 4, REF: 2, EXP: 2, ALT: 0.5 }, active: true, sort: 4,
  },
  {
    name: "Beach tennis", icon: "beach", color: "#2EB8F0", format: "duel", scoring: "sets",
    params: { best_of: 3 }, weights: { VEL: 2, RES: 2, FOR: 1, TEC: 3, REF: 3, EXP: 2, ALT: 0.5 }, active: true, sort: 5,
  },
  {
    name: "Corrida", icon: "corrida", color: "#D45CF5", format: "multi", scoring: "none",
    params: {}, weights: { VEL: 4, RES: 5, FOR: 1, TEC: 0.5, EXP: 2 }, active: true, sort: 6,
  },
  {
    name: "Academia", icon: "academia", color: "#14B8A6", format: "multi", scoring: "none",
    params: {}, weights: { FOR: 5, RES: 3, VEL: 1, TEC: 1, EXP: 2 }, active: true, sort: 7,
  },
];

/** Esportes que entraram depois do primeiro seed: criados uma vez em bancos antigos. */
export const LATE_SPORTS = ["academia"];

export const DEFAULT_SETTINGS: Settings = {
  id: 1,
  access_code: "NETZ2026",
  min_stake: 1,
  max_stake: 1000,
  margin: 1.06,
};

export const FORMAT_LABEL = {
  duel: "Confronto (A x B)",
  duel_draw: "Confronto com empate",
  multi: "Vários competidores",
} as const;

export const SCORING_LABEL = {
  sets: "Por sets",
  goals: "Por gols/pontos",
  none: "Só o vencedor",
} as const;

export const ICONS = ["futebol", "volei", "pingpong", "futevolei", "beach", "corrida", "basquete", "xadrez", "natacao", "bike", "academia", "outro"] as const;
