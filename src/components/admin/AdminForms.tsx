"use client";

import { useActionState, useState, useTransition } from "react";
import { addGuest, resetPassword, saveSettings, saveSport, setOverride } from "@/app/admin/actions";
import type { FormState } from "@/app/actions";
import { FORMAT_LABEL, ICONS, SCORING_LABEL } from "@/lib/defaults";
import { ATTRS } from "@/lib/overall";
import type { Sport } from "@/lib/types";
import { SportIcon } from "../Icons";

type Bound = (prev: FormState, fd: FormData) => Promise<FormState>;

function Msg({ state }: { state: FormState }) {
  if (state?.error) return <p className="alert alert-error" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="alert alert-ok" role="status">{state.ok}</p>;
  return null;
}

export function SettingsForm({ values }: { values: { access_code: string; min_stake: number; max_stake: number } }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 14 }}>
      <div className="form-grid cols-2">
        <label className="field">
          <span>Aposta mínima (R$)</span>
          <input className="input" name="min_stake" inputMode="decimal" defaultValue={values.min_stake} required />
        </label>
        <label className="field">
          <span>Limite por aposta (R$)</span>
          <input className="input" name="max_stake" inputMode="decimal" defaultValue={values.max_stake} required />
          <small>Vale para todos os jogos, a menos que o jogo tenha um limite próprio.</small>
        </label>
      </div>
      <Msg state={state} />
      <div><button className="btn" disabled={pending}>Salvar configurações</button></div>
    </form>
  );
}

export function SportForm({ sport }: { sport?: Sport }) {
  const [state, action, pending] = useActionState(saveSport, undefined);
  const [format, setFormat] = useState(sport?.format ?? "duel");
  const [scoring, setScoring] = useState(sport?.scoring ?? "none");
  const [icon, setIcon] = useState(sport?.icon ?? "outro");
  const [color, setColor] = useState(sport?.color ?? "#7329CF");
  const [weights, setWeights] = useState<Record<string, number>>(
    Object.fromEntries(ATTRS.map((a) => [a.key, sport?.weights[a.key] ?? (["TEC", "EXP"].includes(a.key) ? 2 : 1)])),
  );
  return (
    <form action={action} className="stack" style={{ gap: 18 }}>
      {sport && <input type="hidden" name="id" value={sport.id} />}
      <input type="hidden" name="icon" value={icon} />
      <div className="form-grid cols-2">
        <label className="field">
          <span>Nome</span>
          <input className="input" name="name" defaultValue={sport?.name} maxLength={30} required />
        </label>
        <label className="field">
          <span>Cor</span>
          <input className="input" type="color" name="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ padding: 4 }} />
        </label>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <span>Ícone</span>
        <div className="chips">
          {ICONS.map((i) => (
            <button
              type="button"
              key={i}
              className="iconbtn"
              aria-label={i}
              aria-pressed={icon === i}
              onClick={() => setIcon(i)}
              style={icon === i ? { background: color, color: "#fff", borderColor: color } : undefined}
            >
              <SportIcon name={i} />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="form-grid cols-2">
        <label className="field">
          <span>Formato</span>
          <select className="select" name="format" value={format} onChange={(e) => setFormat(e.target.value as Sport["format"])}>
            {Object.entries(FORMAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {format !== "multi" && (
          <label className="field">
            <span>Como se conta o placar</span>
            <select className="select" name="scoring" value={scoring} onChange={(e) => setScoring(e.target.value as Sport["scoring"])}>
              {Object.entries(SCORING_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <small>
              {scoring === "sets" && "Gera mercados de placar em sets e set decisivo."}
              {scoring === "goals" && "Gera placar exato e mais/menos gols."}
              {scoring === "none" && "Só o mercado de vencedor."}
            </small>
          </label>
        )}
        {format === "multi" && <input type="hidden" name="scoring" value="none" />}
        {format !== "multi" && scoring === "sets" && (
          <label className="field">
            <span>Padrão de sets</span>
            <select className="select" name="best_of" defaultValue={sport?.params.best_of ?? 3}>
              {[1, 3, 5].map((n) => <option key={n} value={n}>{n === 1 ? "Set único" : `Melhor de ${n}`}</option>)}
            </select>
          </label>
        )}
        {format !== "multi" && scoring === "goals" && (
          <label className="field">
            <span>Média de gols/pontos por jogo</span>
            <input className="input" name="avg_goals" inputMode="decimal" defaultValue={sport?.params.avg_goals ?? 3} />
          </label>
        )}
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <span>Peso de cada atributo no overall deste esporte</span>
        <small style={{ marginBottom: 8 }}>0 = não conta. Quanto maior, mais esse atributo pesa.</small>
        <div className="weights">
          {ATTRS.map((a) => (
            <label key={a.key}>
              <span className="row between">{a.long} <b className="num" style={{ fontSize: 18 }}>{weights[a.key]}</b></span>
              <input
                type="range" min={0} max={5} step={0.5} name={`w_${a.key}`} value={weights[a.key]}
                onChange={(e) => setWeights((w) => ({ ...w, [a.key]: Number(e.target.value) }))}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <label className="check">
        <input type="checkbox" name="active" defaultChecked={sport?.active ?? true} />
        Categoria ativa (aparece nos perfis e no ranking)
      </label>
      <Msg state={state} />
      <div><button className="btn btn-lime" disabled={pending}>{sport ? "Salvar categoria" : "Criar categoria"}</button></div>
    </form>
  );
}

export function OverrideForm({ userId, sportId, current, auto }: { userId: string; sportId: string; current: number | null; auto: number }) {
  const [state, action, pending] = useActionState(setOverride.bind(null, userId, sportId) as Bound, undefined);
  return (
    <form action={action} className="row" style={{ gap: 6 }}>
      <input
        className="input" name="ovr" inputMode="numeric" defaultValue={current ?? ""} placeholder={String(auto)}
        style={{ width: 76, minHeight: 36, textAlign: "center" }} aria-label="Overall fixo"
      />
      <button className="btn btn-ghost btn-sm" disabled={pending}>Fixar</button>
      {state?.error && <span className="small loss">{state.error}</span>}
      {state?.ok && <span className="small muted">{state.ok}</span>}
    </form>
  );
}

export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [temp, setTemp] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="stack" style={{ gap: 6 }}>
      <button
        type="button" className="btn btn-ghost btn-sm" disabled={pending}
        onClick={() => {
          if (!window.confirm(`Gerar uma senha nova para ${name}?`)) return;
          start(async () => setTemp(await resetPassword(userId)));
        }}
      >
        Resetar senha
      </button>
      {temp && <span className="small">Senha temporária: <b className="num" style={{ fontSize: 18 }}>{temp}</b>. Passe para a pessoa trocar no perfil.</span>}
    </span>
  );
}

export function GuestForm() {
  const [state, action, pending] = useActionState(addGuest, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}>
        <input className="input" name="name" placeholder="Nome, como a pessoa vai se cadastrar" aria-label="Nome" maxLength={40} required />
        <button className="btn btn-sm" disabled={pending}>{pending ? "Salvando…" : "Pré-cadastrar"}</button>
      </div>
      <Msg state={state} />
    </form>
  );
}
