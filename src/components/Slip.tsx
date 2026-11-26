"use client";

import { createContext, useContext, useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { placeBet, quoteBet } from "@/app/actions";
import { fmtOdd, money } from "@/lib/format";
import { Icon } from "./Icons";

export interface SlipLeg {
  selectionId: string;
  eventId: string;
  marketId: string;
  label: string;
  marketLabel: string;
  eventTitle: string;
  odd: number;
  maxStake: number;
}

interface Ctx {
  legs: SlipLeg[];
  toggle: (leg: SlipLeg) => void;
  remove: (selectionId: string) => void;
  clear: () => void;
  canBet: boolean;
  notify: (msg: string) => void;
}

const SlipCtx = createContext<Ctx | null>(null);
const KEY = "betz-slip";

export function SlipProvider({ children, canBet }: { children: React.ReactNode; canBet: boolean }) {
  const [legs, setLegs] = useState<SlipLeg[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      const saved = raw ? (JSON.parse(raw) as SlipLeg[]) : [];
      // cupom de versões antigas (sem mercado ou com vários jogos) é descartado
      if (saved.length && saved.every((l) => l.marketId && l.eventId === saved[0].eventId)) setLegs(saved);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(legs));
    } catch {}
  }, [legs]);
  const value = useMemo<Ctx>(
    () => ({
      legs,
      canBet,
      toggle: (leg) => {
        if (legs.some((l) => l.selectionId === leg.selectionId)) return setLegs(legs.filter((l) => l.selectionId !== leg.selectionId));
        // a combinada vale dentro do mesmo jogo: outro jogo começa um cupom novo
        if (legs.length && legs[0].eventId !== leg.eventId) {
          setToast(`Cupom trocado para ${leg.eventTitle}. A combinada junta opções do mesmo jogo.`);
          return setLegs([leg]);
        }
        // uma opção por mercado: troca a do mesmo mercado
        setLegs([...legs.filter((l) => l.marketId !== leg.marketId), leg]);
      },
      remove: (id) => setLegs((cur) => cur.filter((l) => l.selectionId !== id)),
      clear: () => setLegs([]),
      notify: setToast,
    }),
    [legs, canBet],
  );
  return (
    <SlipCtx.Provider value={value}>
      {children}
      {toast && <div className="toast" role="status">{toast}</div>}
    </SlipCtx.Provider>
  );
}

export const useSlip = () => {
  const c = useContext(SlipCtx);
  if (!c) throw new Error("SlipProvider ausente");
  return c;
};

export function OddButton({
  leg,
  disabled,
  outcome,
  baseOdd,
  display,
}: {
  leg: SlipLeg;
  disabled?: boolean;
  outcome?: string | null;
  baseOdd?: number;
  display?: string;
}) {
  const { legs, toggle, canBet } = useSlip();
  const active = legs.some((l) => l.selectionId === leg.selectionId);
  const off = disabled || !canBet;
  const moved = baseOdd && Math.abs(baseOdd - leg.odd) >= 0.01 ? (leg.odd > baseOdd ? "up" : "down") : null;
  return (
    <button
      type="button"
      className={`odd${outcome === "won" ? " won" : ""}`}
      aria-pressed={active}
      disabled={off}
      onClick={() => toggle(leg)}
      title={moved ? `Odd inicial ${fmtOdd(baseOdd!)}` : undefined}
    >
      <span className="odd-label">{display ?? leg.label}</span>
      <span className="odd-value">
        {moved && (
          <span className={`moved ${moved === "up" ? "win" : "loss"}`} aria-label={moved === "up" ? "subiu" : "caiu"}>
            {moved === "up" ? "▲" : "▼"}{" "}
          </span>
        )}
        {fmtOdd(leg.odd)}
      </span>
    </button>
  );
}

function SlipPanel({ min, onDone }: { min: number; onDone?: () => void }) {
  const { legs, remove, clear, notify } = useSlip();
  const router = useRouter();
  const [stake, setStake] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<{ pot: number; prize: number } | null>(null);
  const [pending, start] = useTransition();
  const totalOdd = Math.round(legs.reduce((a, l) => a * l.odd, 1) * 100) / 100;
  const max = legs.length ? Math.min(...legs.map((l) => l.maxStake)) : 0;
  const value = Number(stake.replace(",", "."));
  const ids = legs.map((l) => l.selectionId).join(",");

  // o prêmio depende do pote do jogo, então quem calcula é o servidor
  useEffect(() => {
    if (!ids) return setQuote(null);
    let alive = true;
    const t = setTimeout(async () => {
      const q = await quoteBet(ids.split(","), Number.isFinite(value) ? value : 0);
      if (alive) setQuote(q);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [ids, value]);

  const submit = () => {
    setError(null);
    start(async () => {
      const r = await placeBet(legs.map((l) => l.selectionId), value);
      if (!r.ok) return setError(r.error);
      notify(`Aposta feita. Se acertar, leva até ${money(r.prize)}.`);
      clear();
      setStake("");
      router.refresh();
      onDone?.();
    });
  };

  return (
    <div className="slip cut">
      <div className="slip-head">
        <h2>Cupom</h2>
        <span className="slip-count">{legs.length}</span>
      </div>
      {legs.length === 0 ? (
        <p className="slip-empty">
          Toque numa odd para montar sua aposta. Junte opções de mercados diferentes do mesmo jogo para fazer uma combinada.
        </p>
      ) : (
        <div className="slip-body">
          <p className="small muted" style={{ margin: 0 }}>{legs[0].eventTitle}</p>
          {legs.map((l) => (
            <div className="slip-leg" key={l.selectionId}>
              <div>
                <b>{l.label}</b>
                <span>{l.marketLabel}</span>
              </div>
              <span className="num">{fmtOdd(l.odd)}</span>
              <button className="slip-x" onClick={() => remove(l.selectionId)} aria-label={`Remover ${l.label}`}>
                <Icon name="x" width={16} height={16} />
              </button>
            </div>
          ))}
          <div className="slip-total">
            <span className="muted small">{legs.length > 1 ? `Combinada com ${legs.length} opções` : "Aposta simples"}</span>
            <span className="num">{fmtOdd(totalOdd)}</span>
          </div>
          <label className="field">
            <span>Quanto você aposta</span>
            <div className="stake-input">
              <input
                className="input"
                inputMode="decimal"
                placeholder="0"
                value={stake}
                onChange={(e) => setStake(e.target.value.replace(/[^\d,.]/g, ""))}
                aria-describedby="stake-hint"
              />
            </div>
            <small id="stake-hint">De {money(min)} até {money(max)} neste jogo.</small>
          </label>
          <div className="quick">
            {[10, 50, 100].filter((v) => v <= max).map((v) => (
              <button key={v} type="button" onClick={() => setStake(String(v))}>{v}</button>
            ))}
            <button type="button" onClick={() => setStake(String(max))}>Máx</button>
          </div>
          <div className="payout">
            <span className="small muted">Se acertar, leva até</span>
            <span className="num">{money(value > 0 ? (quote?.prize ?? 0) : 0)}</span>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            Pote do jogo{value > 0 ? " com você" : ""}: {money(quote?.pot ?? 0)}. Ele é dividido entre quem acertar, na
            proporção valor x odd. Se mais gente acertar, o prêmio diminui.
          </p>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button className="btn btn-lime btn-block" disabled={pending || !(value > 0)} onClick={submit}>
            {pending ? "Registrando…" : "Fazer aposta"}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={clear}>Limpar cupom</button>
        </div>
      )}
    </div>
  );
}

const showsSlip = (path: string) => path === "/" || path.startsWith("/evento");

/** Grade com o cupom ao lado, só nas telas de jogos. */
export function SlipLayout({ min, children }: { min: number; children: React.ReactNode }) {
  const { canBet } = useSlip();
  const path = usePathname();
  const show = canBet && showsSlip(path);
  return (
    <div className={show ? "layout-slip" : undefined}>
      <div style={{ minWidth: 0 }}>{children}</div>
      {show && <SlipDock min={min} />}
    </div>
  );
}

/** Coluna fixa no desktop, botão flutuante + gaveta no celular. */
function SlipDock({ min }: { min: number }) {
  const { legs } = useSlip();
  const [open, setOpen] = useState(false);
  const totalOdd = legs.reduce((a, l) => a * l.odd, 1);
  return (
    <>
      <aside className="slip-col slip-desktop">
        <SlipPanel min={min} />
      </aside>
      {legs.length > 0 && !open && (
        <button className="slip-fab" onClick={() => setOpen(true)}>
          <span>Cupom ({legs.length})</span>
          <span className="num">{fmtOdd(Math.round(totalOdd * 100) / 100)}</span>
        </button>
      )}
      {open && (
        <>
          <div className="sheet-backdrop" onClick={() => setOpen(false)} />
          <div className="sheet" role="dialog" aria-label="Cupom de apostas">
            <SlipPanel min={min} onDone={() => setOpen(false)} />
            <button className="btn btn-ghost btn-block" style={{ clipPath: "none" }} onClick={() => setOpen(false)}>Fechar</button>
          </div>
        </>
      )}
    </>
  );
}
