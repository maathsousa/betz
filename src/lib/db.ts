import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";

/**
 * Camada de dados mínima. Tudo passa por aqui: se um dia trocar o banco,
 * muda só este arquivo. Com SUPABASE_URL + SUPABASE_SECRET_KEY usa o Supabase;
 * sem eles, usa data/db.json (bom para desenvolvimento local).
 */

export type Table =
  | "settings"
  | "users"
  | "sports"
  | "user_sports"
  | "events"
  | "sides"
  | "markets"
  | "selections"
  | "tickets"
  | "legs"
  | "login_attempts";

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

interface Adapter {
  list<T>(table: Table, where?: Where, columns?: string): Promise<T[]>;
  insert(table: Table, rows: Row | Row[]): Promise<void>;
  update(table: Table, where: Where, patch: Row): Promise<void>;
  remove(table: Table, where: Where): Promise<void>;
}

/* ---------------- Supabase ---------------- */

function supabaseAdapter(client: SupabaseClient): Adapter {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const apply = (q: any, where?: Where) => {
    for (const [k, v] of Object.entries(where ?? {})) {
      if (Array.isArray(v)) q = q.in(k, v.length ? v : ["00000000-0000-0000-0000-000000000000"]);
      else if (v === null) q = q.is(k, null);
      else q = q.eq(k, v);
    }
    return q;
  };
  return {
    async list<T>(table: Table, where?: Where, columns?: string) {
      const out: T[] = [];
      const page = 1000;
      for (let from = 0; ; from += page) {
        const { data, error } = await apply(client.from(table).select(columns ?? "*"), where).range(from, from + page - 1);
        if (error) throw new Error(`[db] ${table}: ${error.message}`);
        out.push(...(data as T[]));
        if (!data || data.length < page) break;
      }
      return out;
    },
    async insert(table, rows) {
      const { error } = await client.from(table).insert(rows);
      if (error) throw new Error(`[db] ${table}: ${error.message}`);
    },
    async update(table, where, patch) {
      const { error } = await apply(client.from(table).update(patch), where);
      if (error) throw new Error(`[db] ${table}: ${error.message}`);
    },
    async remove(table, where) {
      const { error } = await apply(client.from(table).delete(), where);
      if (error) throw new Error(`[db] ${table}: ${error.message}`);
    },
  };
}

/* ---------------- JSON local ---------------- */

function jsonAdapter(): Adapter {
  const file = path.join(process.cwd(), "data", "db.json");
  let lock: Promise<unknown> = Promise.resolve();
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = lock.then(fn, fn);
    lock = run.catch(() => undefined);
    return run;
  };
  const read = async (): Promise<Record<string, Row[]>> => {
    try {
      return JSON.parse(await fs.readFile(file, "utf8"));
    } catch {
      return {};
    }
  };
  const write = async (data: Record<string, Row[]>) => {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(data, null, 1));
    await fs.rename(tmp, file);
  };
  const match = (row: Row, where?: Where) =>
    Object.entries(where ?? {}).every(([k, v]) =>
      Array.isArray(v) ? v.includes(row[k]) : v === null ? row[k] == null : row[k] === v,
    );
  return {
    list: <T>(table: Table, where?: Where, columns?: string) =>
      serial(async () => {
        const cols = columns?.split(",").map((c) => c.trim());
        return ((await read())[table] ?? [])
          .filter((r) => match(r, where))
          .map((r) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c] ?? null])) : { ...r })) as T[];
      }),
    insert: (table, rows) =>
      serial(async () => {
        const db = await read();
        db[table] = [...(db[table] ?? []), ...(Array.isArray(rows) ? rows : [rows])];
        await write(db);
      }),
    update: (table, where, patch) =>
      serial(async () => {
        const db = await read();
        db[table] = (db[table] ?? []).map((r) => (match(r, where) ? { ...r, ...patch } : r));
        await write(db);
      }),
    remove: (table, where) =>
      serial(async () => {
        const db = await read();
        db[table] = (db[table] ?? []).filter((r) => !match(r, where));
        await write(db);
      }),
  };
}

const g = globalThis as unknown as { __betzDb?: Adapter };

export function db(): Adapter {
  if (g.__betzDb) return g.__betzDb;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) {
    g.__betzDb = supabaseAdapter(createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
  } else {
    if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
      throw new Error("Configure SUPABASE_URL e SUPABASE_SECRET_KEY na Vercel.");
    }
    g.__betzDb = jsonAdapter();
  }
  return g.__betzDb;
}

export const uid = () => crypto.randomUUID();
