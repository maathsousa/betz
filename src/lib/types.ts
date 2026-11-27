export type Format = "duel" | "duel_draw" | "multi";
export type Scoring = "sets" | "goals" | "none";
export type AttrKey = "VEL" | "RES" | "FOR" | "TEC" | "REF" | "EXP" | "ALT";

export interface Settings {
  id: number;
  access_code: string;
  min_stake: number;
  max_stake: number;
  margin: number;
}

export interface User {
  id: string;
  name: string;
  name_key: string;
  password_hash: string;
  photo: string | null;
  photo_v: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  birth_year: number | null;
  training_per_week: number | null;
  cardio: number | null;
  strength: number | null;
  coordination: number | null;
  bio: string | null;
  blocked: boolean;
  created_at: string;
}

export type PublicUser = Omit<User, "password_hash" | "name_key">;

export interface Sport {
  id: string;
  name: string;
  icon: string;
  color: string;
  format: Format;
  scoring: Scoring;
  params: { best_of?: number; avg_goals?: number };
  weights: Partial<Record<AttrKey, number>>;
  active: boolean;
  sort: number;
}

export interface UserSport {
  id: string;
  user_id: string;
  sport_id: string;
  years: number;
  level: number;
  per_month: number;
  competed: boolean;
  ovr_delta: number;
  ovr_override: number | null;
}

export type EventStatus = "draft" | "open" | "settled" | "cancelled";

export interface EventRow {
  id: string;
  sport_id: string;
  title: string;
  location: string | null;
  starts_at: string;
  closes_at: string;
  status: EventStatus;
  max_stake: number | null;
  params: { best_of?: number; avg_goals?: number };
  result: EventResult | null;
  created_at: string;
  settled_at: string | null;
}

export type EventResult = (
  | { type: "score"; a: number; b: number }
  | { type: "winner"; winner: string } // side id ou "draw"
  | { type: "order"; order: string[] }
) & {
  /** Mercados criados pelo admin: id do mercado -> id da opção vencedora, ou "void". */
  custom?: Record<string, string>;
};

export interface Side {
  id: string;
  event_id: string;
  label: string;
  members: string[];
  position: number;
}

export type MarketKind = "winner" | "exact" | "total" | "decider" | "podium" | "forecast" | "top5" | "last" | "duel" | "custom";

export interface Market {
  id: string;
  event_id: string;
  kind: MarketKind;
  label: string;
  line: number | null;
  sort: number;
}

export interface Selection {
  id: string;
  market_id: string;
  event_id: string;
  label: string;
  key: string;
  base_odd: number;
  odd: number;
  outcome: "won" | "lost" | "void" | null;
  sort: number;
}

export type TicketStatus = "pending" | "won" | "lost" | "void";

export interface Ticket {
  id: string;
  user_id: string;
  stake: number;
  odd: number;
  status: TicketStatus;
  payout: number;
  created_at: string;
}

export interface Leg {
  id: string;
  ticket_id: string;
  selection_id: string;
  event_id: string;
  odd: number;
  label: string;
  market_label: string;
  event_title: string;
  outcome: "won" | "lost" | "void" | null;
}

export interface Session {
  uid: string;
  role: "user" | "admin";
  name: string;
  exp: number;
}
