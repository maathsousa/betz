"use client";

import { useMemo, useState, useTransition } from "react";
import { createEvent, createGuest } from "@/app/admin/actions";
import { buildMarkets } from "@/lib/odds";
import { fmtOdd } from "@/lib/format";
import type { Format, Scoring } from "@/lib/types";
import { Avatar } from "../Avatar";
import { SportIcon } from "../Icons";

interface SportOpt {
  id: string;
  name: string;
  icon: string;
  color: string;
  format: Format;
  scoring: Scoring;
  params: { best_of?: number; avg_goals?: number };
}
interface Athlete {
  id: string;
  name: string;
  photo_v: number | null;
  ovr: Record<string, number>;
  guest?: boolean;
}

type SideDraft = { label: string; members: string[] };

export function EventCreator({ sports, athletes: initial, margin, defaultMax }: { sports: SportOpt[]; athletes: Athlete[]; margin: number; defaultMax: number }) {
  const [athletes, setAthletes] = useState(initial);
  const [sportId, setSportId] = useState(sports[0]?.id ?? "");
  const sport = sports.find((s) => s.id === sportId);
  const [sides, setSides] = useState<SideDraft[]>([{ label: "", members: [] }, { label: "", members: [] }]);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [maxStake, setMaxStake] = useState("");
  const [bestOf, setBestOf] = useState("");
  const [avgGoals, setAvgGoals] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const used = new Set(sides.flatMap((s) => s.members));
  const byId = (id: string) => athletes.find((a) => a.id === id)!;
  const sideOvr = (s: SideDraft) =>
    s.members.length ? Math.round(s.members.reduce((a, id) => a + (byId(id)?.ovr[sportId] ?? 50), 0) / s.members.length) : null;
  const defaultLabel = (s: SideDraft) => {
    const n = s.members.map((id) => byId(id).name.split(" ")[0]);
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}` : (n[0] ?? "");
  };

  const preview = useMemo(() => {
    if (!sport) return null;
    const ready = sides.filter((s) => s.members.length);
    if (ready.length < 2 || (sport.format !== "multi" && ready.length !== 2)) return null;
    const params = { ...sport.params };
    if (bestOf) params.best_of = Number(bestOf);
    if (avgGoals) params.avg_goals = Number(avgGoals.replace(",", "."));
    return buildMarkets(
      ready.map((s, i) => ({ id: String(i), label: s.label || defaultLabel(s), ovr: sideOvr(s) ?? 50 })),
      sport.format,
      sport.scoring,
      params,
      margin,
    ).find((m) => m.kind === "winner");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sides, sport, bestOf, avgGoals, margin]);

  const changeSport = (id: string) => {
    setSportId(id);
    const sp = sports.find((s) => s.id === id);
    if (sp?.format === "multi") setSides((cur) => (cur.length < 3 ? [...cur, { label: "", members: [] }] : cur));
    else setSides((cur) => cur.slice(0, 2));
    setBestOf("");
    setAvgGoals("");
  };

  const update = (i: number, patch: Partial<SideDraft>) => setSides((cur) => cur.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const submit = () => {
    setError(null);
    start(async () => {
      const r = await createEvent({
        sport_id: sportId, title, location, starts_at: startsAt, closes_at: closesAt, max_stake: maxStake,
        best_of: bestOf, avg_goals: avgGoals, sides,
      });
      if (r?.error) setError(r.error);
    });
  };

  if (!sports.length) return <p className="alert">Crie ou ative uma categoria antes de montar um jogo.</p>;

  const isMulti = sport?.format === "multi";

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="panel cut">
        <h2>Esporte</h2>
        <div className="filters" style={{ marginBottom: 0, flexWrap: "wrap" }}>
          {sports.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={s.id === sportId ? "true" : undefined}
              style={{ "--sport": s.color } as React.CSSProperties}
              onClick={() => changeSport(s.id)}
            >
              <SportIcon name={s.icon} />
              {s.name}
            </button>
          ))}
        </div>
      </section>

      <section className="panel cut">
        <h2>{isMulti ? "Competidores" : "Quem joga contra quem"}</h2>
        <p className="muted small" style={{ marginTop: -6, marginBottom: 14 }}>
          {isMulti
            ? "Cada competidor pode ser uma pessoa ou uma equipe."
            : "Coloque uma pessoa de cada lado, ou monte duplas e times."}
        </p>
        <div className="side-builder" style={{ gridTemplateColumns: isMulti ? undefined : "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {sides.map((s, i) => (
            <div className="side-card" key={i}>
              <div className="row between">
                <b>{isMulti ? `Competidor ${i + 1}` : i === 0 ? "Lado A" : "Lado B"}</b>
                <span className="row" style={{ gap: 8 }}>
                  {sideOvr(s) != null && <span className="num" style={{ fontSize: 24, fontWeight: 900 }}>{sideOvr(s)} <span className="small muted">OVR</span></span>}
                  {isMulti && sides.length > 2 && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setSides((cur) => cur.filter((_, j) => j !== i))}>Tirar</button>
                  )}
                </span>
              </div>
              <div className="chips">
                {s.members.map((id) => (
                  <span className="chip" key={id}>
                    <Avatar user={byId(id)} size={24} color={sport?.color} />
                    {byId(id).name}
                    {byId(id).guest && <span className="small muted">sem conta</span>}
                    <span className="small muted num">{byId(id).ovr[sportId]}</span>
                    <button type="button" aria-label={`Tirar ${byId(id).name}`} onClick={() => update(i, { members: s.members.filter((m) => m !== id) })}>×</button>
                  </span>
                ))}
              </div>
              {athletes.some((a) => !used.has(a.id)) && <select
                className="select"
                value=""
                aria-label="Adicionar atleta"
                onChange={(e) => e.target.value && update(i, { members: [...s.members, e.target.value] })}
              >
                <option value="">Adicionar atleta…</option>
                {athletes.filter((a) => !used.has(a.id)).map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.ovr[sportId]}){a.guest ? ", sem conta" : ""}</option>
                ))}
              </select>}
              <GuestAdder
                sportId={sportId}
                onAdd={(a) => {
                  setAthletes((cur) => [...cur, a].sort((x, y) => x.name.localeCompare(y.name, "pt-BR")));
                  update(i, { members: [...s.members, a.id] });
                }}
              />
              {s.members.length > 1 && (
                <input className="input" placeholder={`Nome do time (padrão: ${defaultLabel(s)})`} value={s.label} maxLength={40} onChange={(e) => update(i, { label: e.target.value })} />
              )}
            </div>
          ))}
        </div>
        {isMulti && (
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => setSides((cur) => [...cur, { label: "", members: [] }])}>
            Adicionar competidor
          </button>
        )}
        {preview && (
          <div style={{ marginTop: 16 }}>
            <p className="small muted" style={{ marginBottom: 8 }}>Odds sugeridas pelo overall (você ajusta depois de criar):</p>
            <div className="market-grid">
              {preview.selections.map((sel) => (
                <div className="odd" key={sel.key} style={{ cursor: "default" }}>
                  <span className="odd-label">{sel.label}</span>
                  <span className="odd-value">{fmtOdd(sel.odd)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="panel cut">
        <h2>Quando e onde</h2>
        <div className="form-grid cols-2">
          <label className="field">
            <span>Início do jogo</span>
            <input className="input" type="datetime-local" value={startsAt} onChange={(e) => { setStartsAt(e.target.value); if (!closesAt) setClosesAt(e.target.value); }} required />
          </label>
          <label className="field">
            <span>Apostas fecham em</span>
            <input className="input" type="datetime-local" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
            <small>Horário de Brasília. Se ficar vazio, fecha no início do jogo.</small>
          </label>
          <label className="field">
            <span>Título (opcional)</span>
            <input className="input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Final do torneio de sexta" />
          </label>
          <label className="field">
            <span>Local (opcional)</span>
            <input className="input" value={location} maxLength={60} onChange={(e) => setLocation(e.target.value)} placeholder="Ex.: Quadra do clube" />
          </label>
          <label className="field">
            <span>Limite por aposta neste jogo (R$)</span>
            <input className="input" inputMode="decimal" value={maxStake} onChange={(e) => setMaxStake(e.target.value)} placeholder={`Padrão: ${defaultMax}`} />
          </label>
          {sport?.scoring === "sets" && (
            <label className="field">
              <span>Formato dos sets</span>
              <select className="select" value={bestOf} onChange={(e) => setBestOf(e.target.value)}>
                <option value="">Padrão da categoria (melhor de {sport.params.best_of ?? 3})</option>
                {[1, 3, 5].map((n) => <option key={n} value={n}>{n === 1 ? "Set único" : `Melhor de ${n}`}</option>)}
              </select>
            </label>
          )}
          {sport?.scoring === "goals" && (
            <label className="field">
              <span>Média de gols/pontos por jogo</span>
              <input className="input" inputMode="decimal" value={avgGoals} onChange={(e) => setAvgGoals(e.target.value)} placeholder={`Padrão: ${sport.params.avg_goals ?? 3}`} />
              <small>Ajusta a linha de “mais/menos” e o placar exato.</small>
            </label>
          )}
        </div>
      </section>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <div>
        <button className="btn btn-lime" disabled={pending} onClick={submit}>{pending ? "Criando…" : "Criar jogo e revisar odds"}</button>
      </div>
    </div>
  );
}

/** Escala alguém que ainda não criou conta. Vira um pré-cadastro que a pessoa assume depois. */
function GuestAdder({ sportId, onAdd }: { sportId: string; onAdd: (a: Athlete) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [ovr, setOvr] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open)
    return (
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
        Adicionar pessoa sem conta
      </button>
    );
  const add = () =>
    start(async () => {
      setError(null);
      const r = await createGuest(name, sportId, ovr);
      if ("error" in r) return setError(r.error);
      onAdd({ id: r.id, name: r.name, photo_v: null, ovr: r.ovr, guest: true });
      setName("");
      setOvr("");
      setOpen(false);
    });
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 8 }}>
        <input
          className="input"
          placeholder="Nome, como a pessoa vai se cadastrar"
          aria-label="Nome da pessoa"
          value={name}
          maxLength={40}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <input
          className="input"
          style={{ width: 92 }}
          inputMode="numeric"
          placeholder="OVR"
          aria-label="Overall estimado neste esporte (opcional)"
          value={ovr}
          onChange={(e) => setOvr(e.target.value.replace(/\D/g, "").slice(0, 2))}
        />
      </div>
      <small className="muted">
        Overall opcional. Sem ele, a pessoa entra com o padrão de quem ainda não preencheu o perfil. Quando ela criar a conta com este nome, assume o perfil.
      </small>
      {error && <span className="small loss">{error}</span>}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-sm" disabled={pending || name.trim().length < 2} onClick={add}>
          {pending ? "Adicionando…" : "Adicionar"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancelar</button>
      </div>
    </div>
  );
}
