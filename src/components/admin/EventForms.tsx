"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { addCustomMarket, saveOdds, settle, updateEventInfo } from "@/app/admin/actions";
import type { FormState } from "@/app/actions";
import { fmtOdd } from "@/lib/format";

type Bound = (prev: FormState, fd: FormData) => Promise<FormState>;

function Msg({ state }: { state: FormState }) {
  if (state?.error) return <p className="alert alert-error" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="alert alert-ok" role="status">{state.ok}</p>;
  return null;
}

export function ConfirmButton({
  action,
  label,
  confirm,
  className = "btn btn-ghost btn-sm",
}: {
  action: () => Promise<unknown>;
  label: string;
  confirm?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="stack" style={{ gap: 6 }}>
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            try {
              await action();
            } catch (e) {
              const msg = e instanceof Error ? e.message : "";
              if (!msg.includes("NEXT_REDIRECT")) setError(msg || "Não deu certo. Tente de novo.");
            }
          });
        }}
      >
        {pending ? "Aguarde…" : label}
      </button>
      {error && <span className="small loss">{error}</span>}
    </span>
  );
}

export function EventInfoForm({
  eventId,
  values,
}: {
  eventId: string;
  values: { title: string; location: string; starts_at: string; closes_at: string; max_stake: string };
}) {
  const [state, action, pending] = useActionState(updateEventInfo.bind(null, eventId) as Bound, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 14 }}>
      <div className="form-grid cols-2">
        <label className="field">
          <span>Título</span>
          <input className="input" name="title" defaultValue={values.title} maxLength={80} />
        </label>
        <label className="field">
          <span>Local</span>
          <input className="input" name="location" defaultValue={values.location} maxLength={60} />
        </label>
        <label className="field">
          <span>Início do jogo</span>
          <input className="input" type="datetime-local" name="starts_at" defaultValue={values.starts_at} required />
        </label>
        <label className="field">
          <span>Apostas fecham em</span>
          <input className="input" type="datetime-local" name="closes_at" defaultValue={values.closes_at} required />
        </label>
        <label className="field">
          <span>Limite por aposta (R$)</span>
          <input className="input" name="max_stake" inputMode="decimal" defaultValue={values.max_stake} placeholder="Padrão das configurações" />
        </label>
      </div>
      <Msg state={state} />
      <div>
        <button className="btn btn-sm" disabled={pending}>Salvar dados</button>
      </div>
    </form>
  );
}

export function OddsEditor({
  eventId,
  markets,
  locked,
}: {
  eventId: string;
  markets: { id: string; label: string; selections: { id: string; label: string; base_odd: number; odd: number }[] }[];
  locked: boolean;
}) {
  const [state, action, pending] = useActionState(saveOdds.bind(null, eventId) as Bound, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 16 }}>
      {markets.map((m) => (
        <div key={m.id}>
          <h3 style={{ fontFamily: "var(--font-ui)", fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{m.label}</h3>
          {m.selections.map((s) => (
            <div className="odd-input" key={s.id}>
              <span>
                {s.label}
                {s.odd !== s.base_odd && <span className="small muted"> (agora {fmtOdd(s.odd)} pelo volume)</span>}
              </span>
              <input
                className="input"
                name={`odd_${s.id}`}
                inputMode="decimal"
                defaultValue={fmtOdd(s.base_odd)}
                disabled={locked}
                aria-label={`Odd de ${s.label}`}
              />
            </div>
          ))}
        </div>
      ))}
      <Msg state={state} />
      {!locked && (
        <div>
          <button className="btn btn-sm" disabled={pending}>Salvar odds</button>
        </div>
      )}
    </form>
  );
}

export function CustomMarketForm({ eventId, competitors }: { eventId: string; competitors: number }) {
  const [state, action, pending] = useActionState(addCustomMarket.bind(null, eventId) as Bound, undefined);
  const [fromSides, setFromSides] = useState(false);
  // o React limpa o formulário depois de criar: a caixa volta desmarcada
  useEffect(() => {
    if (state?.ok) setFromSides(false);
  }, [state]);
  return (
    <form action={action} className="stack" style={{ gap: 14 }}>
      <label className="field">
        <span>Pergunta</span>
        <input className="input" name="label" maxLength={60} placeholder="Ex.: Quem faz o melhor pace?" required />
      </label>
      <label className="check">
        <input type="checkbox" name="from_sides" checked={fromSides} onChange={(e) => setFromSides(e.target.checked)} />
        Usar os {competitors} competidores do jogo como opções
      </label>
      {!fromSides && (
        <label className="field">
          <span>Opções, uma por linha</span>
          <textarea
            className="input"
            name="options"
            rows={5}
            placeholder={"Abaixo de 5:00/km; 3,5\nEntre 5:00 e 5:30/km\nAcima de 5:30/km"}
          />
          <small>Para definir a odd, escreva depois de ponto e vírgula: "Opção; 2,5". Sem odd, todas começam com a mesma chance.</small>
        </label>
      )}
      {fromSides && <p className="small muted" style={{ margin: 0 }}>Cada competidor começa com a mesma odd que tem no mercado de vencedor. Dá para editar depois.</p>}
      <Msg state={state} />
      <div>
        <button className="btn btn-sm" disabled={pending}>{pending ? "Criando…" : "Criar mercado"}</button>
      </div>
    </form>
  );
}

export function SettleForm({
  eventId,
  mode,
  sides,
  allowDraw,
  bestOf,
  customMarkets = [],
}: {
  eventId: string;
  mode: "order" | "winner" | "score";
  sides: { id: string; label: string }[];
  allowDraw: boolean;
  bestOf?: number;
  customMarkets?: { id: string; label: string; selections: { id: string; label: string }[] }[];
}) {
  const [state, action, pending] = useActionState(settle.bind(null, eventId) as Bound, undefined);
  return (
    <form
      action={action}
      className="stack"
      style={{ gap: 14 }}
      onSubmit={(e) => {
        if (!window.confirm("Finalizar o jogo e pagar as apostas? Isso não pode ser desfeito.")) e.preventDefault();
      }}
    >
      {mode === "score" && (
        <div className="form-grid cols-2">
          {sides.map((s, i) => (
            <label className="field" key={s.id}>
              <span>{s.label}{bestOf ? " (sets)" : ""}</span>
              <input className="input num" style={{ fontSize: 24, fontWeight: 800 }} name={i === 0 ? "score_a" : "score_b"} type="number" inputMode="numeric" min={0} required />
            </label>
          ))}
        </div>
      )}
      {mode === "winner" && (
        <div className="stack" style={{ gap: 8 }}>
          {sides.map((s) => (
            <label className="check" key={s.id}>
              <input type="radio" name="winner" value={s.id} required /> {s.label}
            </label>
          ))}
          {allowDraw && (
            <label className="check">
              <input type="radio" name="winner" value="draw" /> Empate
            </label>
          )}
        </div>
      )}
      {mode === "order" && (
        <div className="form-grid cols-2">
          {sides.map((_, i) => (
            <label className="field" key={i}>
              <span>{i + 1}º lugar</span>
              <select className="select" name={`pos_${i + 1}`} required defaultValue="">
                <option value="" disabled>Escolha</option>
                {sides.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      {bestOf && mode === "score" && (
        <p className="small muted">Melhor de {bestOf}: o vencedor fecha com {Math.ceil(bestOf / 2)} sets.</p>
      )}
      {customMarkets.length > 0 && (
        <div className="form-grid cols-2">
          {customMarkets.map((m) => (
            <label className="field" key={m.id}>
              <span>{m.label}</span>
              <select className="select" name={`custom_${m.id}`} required defaultValue="">
                <option value="" disabled>Quem levou?</option>
                {m.selections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                <option value="void">Anular este mercado (devolve)</option>
              </select>
            </label>
          ))}
        </div>
      )}
      <Msg state={state} />
      <div>
        <button className="btn btn-lime" disabled={pending}>{pending ? "Finalizando…" : "Finalizar e pagar apostas"}</button>
      </div>
    </form>
  );
}
