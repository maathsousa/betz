"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { leaveCartela, saveCartela } from "@/app/actions";
import type { Outcome } from "@/lib/odds";
import { money } from "@/lib/format";
import { Bilhete, type BilheteState } from "./Bilhete";

export interface CartelaMarket {
  id: string;
  label: string;
  options: { id: string; label: string; points: number; outcome: Outcome }[];
}

/**
 * O volante: cada pergunta é um bloco, cada opção um quadrinho para marcar com X.
 * Ao lado, o bilhete se monta sozinho conforme a pessoa marca.
 */
export function Cartela({
  eventId,
  markets,
  initial,
  editable,
  hasTicket,
  bilhete,
}: {
  eventId: string;
  markets: CartelaMarket[];
  initial: string[];
  editable: boolean;
  hasTicket: boolean;
  bilhete: {
    serial: string;
    owner: string;
    title: string;
    sport?: string;
    when: string;
    entry: number;
    pot: number;
    state: BilheteState;
    score?: number | null;
    pos?: number | null;
    place?: "first" | "second" | "last" | null;
    payout?: number;
  };
}) {
  const router = useRouter();
  const [picks, setPicks] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const m of markets) for (const o of m.options) if (initial.includes(o.id)) out[m.id] = o.id;
    return out;
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const chosen = useMemo(
    () =>
      markets.flatMap((m) => {
        const o = m.options.find((x) => x.id === picks[m.id]);
        return o ? [{ id: o.id, market: m.label, label: o.label, points: o.points, outcome: editable ? null : o.outcome }] : [];
      }),
    [markets, picks, editable],
  );
  const dirty = useMemo(() => {
    const now = Object.values(picks).sort().join();
    return now !== [...initial].sort().join();
  }, [picks, initial]);
  const max = chosen.reduce((a, p) => a + p.points, 0);

  const toggle = (marketId: string, optionId: string) => {
    if (!editable) return;
    setMsg(null);
    setPicks((cur) => {
      const next = { ...cur };
      if (next[marketId] === optionId) delete next[marketId];
      else next[marketId] = optionId;
      return next;
    });
  };

  const submit = () =>
    start(async () => {
      const r = await saveCartela(eventId, Object.values(picks));
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  const leave = () => {
    if (!window.confirm("Sair do bolão? Sua cartela é apagada e a entrada volta.")) return;
    start(async () => {
      const r = await leaveCartela(eventId);
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
      if (r.ok) {
        setPicks({});
        router.refresh();
      }
    });
  };

  const cta = hasTicket ? "Salvar alterações" : `Entrar no bolão por ${money(bilhete.entry)}`;
  const state: BilheteState = editable ? (hasTicket && !dirty ? "pending" : "draft") : bilhete.state;

  return (
    <div className="cartela-layout">
      <section className="volante" aria-label="Cartela de palpites">
        <header className="volante-head">
          <div>
            <h2>Cartela</h2>
            <p>
              {editable
                ? "Um X por pergunta. Pode deixar pergunta em branco. Zebra vale mais ponto."
                : "Resultado de cada pergunta. O quadro preenchido é o certo."}
            </p>
          </div>
          <span className="volante-count" aria-live="polite">
            <b>{chosen.length}</b>/{markets.length}
          </span>
        </header>

        {markets.map((m, mi) => (
          <fieldset className="vol-market" key={m.id}>
            <legend>
              <span className="vol-n">{String(mi + 1).padStart(2, "0")}</span>
              {m.label}
            </legend>
            <div className="vol-grid">
              {m.options.map((o) => {
                const on = picks[m.id] === o.id;
                const right = !editable && o.outcome === "won";
                return (
                  <button
                    type="button"
                    key={o.id}
                    role="checkbox"
                    aria-checked={on}
                    disabled={!editable}
                    className={`vol-opt${on ? " on" : ""}${right ? " right" : ""}${!editable && on && o.outcome === "lost" ? " wrong" : ""}`}
                    onClick={() => toggle(m.id, o.id)}
                  >
                    <span className="vol-box" aria-hidden="true">
                      {on && (
                        <svg viewBox="0 0 24 24">
                          <path d="M5 5.5 19 18.5M18.5 5 5.5 19" />
                        </svg>
                      )}
                    </span>
                    <span className="vol-label">{o.label}</span>
                    <span className="vol-pts">
                      {o.points}
                      <small>pts</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </section>

      <aside className="cartela-side">
        <Bilhete
          {...bilhete}
          state={state}
          picks={chosen}
          emptyHint={editable ? "Marque os palpites na cartela. Eles aparecem aqui." : "Você não marcou nenhum palpite."}
        >
          {editable && (
            <>
              {msg && <p className={`alert ${msg.ok ? "alert-ok" : "alert-error"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
              <button className="btn btn-lime btn-block" disabled={pending || !chosen.length || (hasTicket && !dirty)} onClick={submit}>
                {pending ? "Registrando…" : hasTicket && !dirty ? "Cartela registrada" : cta}
              </button>
              {hasTicket && (
                <button className="btn btn-ghost btn-sm btn-block" disabled={pending} onClick={leave}>
                  Sair do bolão
                </button>
              )}
            </>
          )}
        </Bilhete>
      </aside>

      {editable && (
        <div className="cartela-bar" role="region" aria-label="Resumo da cartela">
          <span>
            <b className="num">{chosen.length}</b> palpites, até <b className="num">{max}</b> pts
          </span>
          <button className="btn btn-lime btn-sm" disabled={pending || !chosen.length || (hasTicket && !dirty)} onClick={submit}>
            {pending ? "…" : hasTicket && !dirty ? "Registrada" : hasTicket ? "Salvar" : `Entrar, ${money(bilhete.entry)}`}
          </button>
        </div>
      )}
    </div>
  );
}
