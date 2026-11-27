"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { addCustomMarket, addRaceMarket, deleteCustomMarket, deleteOption, saveOdds, settle, updateEventInfo } from "@/app/admin/actions";
import type { FormState } from "@/app/actions";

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
  action: () => Promise<{ error: string } | void | unknown>;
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
              const r = await action();
              if (r && typeof r === "object" && "error" in r) setError(String((r as { error: string }).error));
            } catch (e) {
              const msg = e instanceof Error ? e.message : "";
              if (!msg.includes("NEXT_REDIRECT")) setError("Não deu certo. Recarregue a página e tente de novo.");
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
  values: { title: string; location: string; starts_at: string; closes_at: string };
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
  markets: { id: string; label: string; used: boolean; selections: { id: string; label: string; odd: number; used: boolean }[] }[];
  locked: boolean;
}) {
  const [state, action, pending] = useActionState(saveOdds.bind(null, eventId) as Bound, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 16 }}>
      {markets.map((m) => (
        <div key={m.id}>
          <div className="row between" style={{ alignItems: "start", marginBottom: 6 }}>
            <h3 style={{ fontFamily: "var(--font-ui)", fontSize: 15, fontWeight: 700 }}>{m.label}</h3>
            {!locked && !m.used && (
              <ConfirmButton
                action={deleteCustomMarket.bind(null, m.id)}
                label="Tirar da cartela"
                confirm={`Tirar "${m.label}" da cartela?`}
                className="btn btn-danger btn-sm"
              />
            )}
          </div>
          {m.selections.map((s) => (
            <div className={`odd-input${!locked ? " with-x" : ""}`} key={s.id}>
              <span>{s.label}</span>
              <input
                className="input"
                name={`pts_${s.id}`}
                inputMode="numeric"
                defaultValue={Math.round(s.odd)}
                disabled={locked}
                aria-label={`Pontos de ${s.label}`}
              />
              {!locked &&
                (!s.used && m.selections.length > 2 ? (
                  <ConfirmButton
                    action={deleteOption.bind(null, s.id)}
                    label="×"
                    confirm={`Tirar a opção "${s.label}"?`}
                    className="btn btn-ghost btn-sm opt-x"
                  />
                ) : (
                  <span />
                ))}
            </div>
          ))}
        </div>
      ))}
      <Msg state={state} />
      {!locked && (
        <div>
          <button className="btn btn-sm" disabled={pending}>Salvar pontos</button>
        </div>
      )}
    </form>
  );
}

/** Modelos de pergunta de corrida. "{p}" vira o nome da pessoa escolhida. */
const RACE_TEMPLATES: { name: string; label: string; options: string; person?: boolean }[] = [
  { name: "Tempo do vencedor", label: "Em quanto tempo o vencedor termina?", options: "Menos de 20 min\nEntre 20 e 25 min\nEntre 25 e 30 min\nMais de 30 min" },
  { name: "Pace do vencedor", label: "O vencedor corre abaixo de 5 min/km?", options: "Sim\nNão" },
  { name: "Faixa de tempo", label: "Em qual faixa de tempo {p} termina?", options: "Menos de 25 min\nEntre 25 e 30 min\nEntre 30 e 35 min\nMais de 35 min", person: true },
  { name: "Acima ou abaixo", label: "{p} termina abaixo de 28 minutos?", options: "Abaixo de 28 min\nAcima de 28 min", person: true },
  { name: "Vai caminhar?", label: "{p} caminha em algum trecho?", options: "Sim\nNão", person: true },
  { name: "Todos completam?", label: "Todo mundo completa a prova?", options: "Sim, todo mundo\nNão, alguém para" },
  { name: "Sprint final", label: "Alguma chegada é decidida por menos de 1 segundo?", options: "Sim\nNão" },
  { name: "Fantasia", label: "Alguém corre fantasiado?", options: "Sim\nNão" },
  { name: "Chefe x equipe", label: "O gestor chega antes da média do time dele?", options: "Sim, chega antes\nNão, chega depois" },
];

export function CustomMarketForm({
  eventId,
  competitors,
  race,
}: {
  eventId: string;
  competitors: { id: string; label: string }[];
  race: boolean;
}) {
  const [state, action, pending] = useActionState(addCustomMarket.bind(null, eventId) as Bound, undefined);
  const [fromSides, setFromSides] = useState(false);
  const [label, setLabel] = useState("");
  const [options, setOptions] = useState("");
  const [person, setPerson] = useState(competitors[0]?.label ?? "");
  const [duel, setDuel] = useState<[string, string]>([competitors[0]?.id ?? "", competitors[1]?.id ?? ""]);
  const [raceMsg, setRaceMsg] = useState<string | null>(null);
  const [racing, start] = useTransition();

  // depois de criar, o formulário volta limpo
  useEffect(() => {
    if (state?.ok) {
      setFromSides(false);
      setLabel("");
      setOptions("");
    }
  }, [state]);

  const applyTemplate = (t: (typeof RACE_TEMPLATES)[number]) => {
    setFromSides(false);
    setLabel(t.label.replace("{p}", person.split(" ")[0] || "Fulano"));
    setOptions(t.options);
  };
  const addReady = (kind: "top5" | "last" | "duel") =>
    start(async () => {
      setRaceMsg(null);
      const r = await addRaceMarket(eventId, kind, kind === "duel" ? duel : undefined);
      setRaceMsg(r && "error" in r ? r.error : "Pergunta adicionada à cartela.");
    });

  return (
    <div className="stack" style={{ gap: 18 }}>
      {race && (
        <div className="stack" style={{ gap: 10 }}>
          <h3 style={{ fontFamily: "var(--font-ui)", fontSize: 15, fontWeight: 700 }}>Prontas, com pontos pelo overall</h3>
          <p className="small muted" style={{ marginTop: -6 }}>O resultado sai sozinho da ordem de chegada que você lançar.</p>
          <div className="row wrap-row" style={{ gap: 8 }}>
            {competitors.length >= 7 && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={racing} onClick={() => addReady("top5")}>Top 5</button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" disabled={racing} onClick={() => addReady("last")}>Lanterna (último)</button>
          </div>
          <div className="row wrap-row" style={{ gap: 8 }}>
            <select className="select" style={{ width: "auto" }} value={duel[0]} aria-label="Primeira pessoa do duelo" onChange={(e) => setDuel([e.target.value, duel[1]])}>
              {competitors.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <span className="muted">x</span>
            <select className="select" style={{ width: "auto" }} value={duel[1]} aria-label="Segunda pessoa do duelo" onChange={(e) => setDuel([duel[0], e.target.value])}>
              {competitors.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <button type="button" className="btn btn-ghost btn-sm" disabled={racing} onClick={() => addReady("duel")}>Adicionar duelo</button>
          </div>
          {raceMsg && <p className="small" role="status">{raceMsg}</p>}
          <p className="small muted">Lanterna e "vai caminhar" só com quem topar a brincadeira.</p>
        </div>
      )}

      {race && (
        <div className="stack" style={{ gap: 10 }}>
          <h3 style={{ fontFamily: "var(--font-ui)", fontSize: 15, fontWeight: 700 }}>Modelos de tempo e diversão</h3>
          <p className="small muted" style={{ marginTop: -6 }}>Preenchem o formulário abaixo. Ajuste os números e crie. O resultado destas você escolhe ao finalizar.</p>
          <label className="field" style={{ maxWidth: 280 }}>
            <span>Pessoa, para os modelos individuais</span>
            <select className="select" value={person} onChange={(e) => setPerson(e.target.value)}>
              {competitors.map((c) => <option key={c.id} value={c.label}>{c.label}</option>)}
            </select>
          </label>
          <div className="row wrap-row" style={{ gap: 8 }}>
            {RACE_TEMPLATES.map((t) => (
              <button type="button" key={t.name} className="btn btn-ghost btn-sm" onClick={() => applyTemplate(t)}>{t.name}</button>
            ))}
          </div>
        </div>
      )}

      <form action={action} className="stack" style={{ gap: 14 }}>
        {race && <h3 style={{ fontFamily: "var(--font-ui)", fontSize: 15, fontWeight: 700 }}>Sua pergunta</h3>}
        <label className="field">
          <span>Pergunta</span>
          <input className="input" name="label" maxLength={80} placeholder="Ex.: Quem faz o melhor pace?" value={label} onChange={(e) => setLabel(e.target.value)} required />
        </label>
        <label className="check">
          <input type="checkbox" name="from_sides" checked={fromSides} onChange={(e) => setFromSides(e.target.checked)} />
          Usar os {competitors.length} competidores do jogo como opções
        </label>
        {fromSides && (
          <p className="small muted" style={{ margin: 0 }}>
            Cada competidor começa valendo os mesmos pontos que tem na pergunta de vencedor. Dá para editar depois.
          </p>
        )}
        <label className="field">
          <span>{fromSides ? "Opções a mais, além dos competidores (opcional)" : "Opções, uma por linha"}</span>
          <textarea
            className="input"
            name="options"
            rows={fromSides ? 3 : 5}
            value={options}
            onChange={(e) => setOptions(e.target.value)}
            placeholder={fromSides ? "Ninguém\nEmpate; 40" : "Abaixo de 5:00/km; 35\nEntre 5:00 e 5:30/km\nAcima de 5:30/km"}
          />
          <small>
            Uma por linha. Para definir os pontos, escreva depois de ponto e vírgula: "Opção; 35". Sem pontos, a opção vale o mesmo que uma escolha ao acaso.
          </small>
        </label>
        <Msg state={state} />
        <div>
          <button className="btn btn-sm" disabled={pending}>{pending ? "Criando…" : "Criar pergunta"}</button>
        </div>
      </form>
    </div>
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
