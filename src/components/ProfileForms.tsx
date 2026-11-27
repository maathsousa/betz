"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { changePassword, removePhoto, saveProfile, savePhoto } from "@/app/actions";
import { SportIcon } from "./Icons";

interface SportLite {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface US {
  sport_id: string;
  years: number;
  level: number;
  per_month: number;
  competed: boolean;
}

interface Me {
  height_cm: number | null;
  weight_kg: number | null;
  birth_year: number | null;
  training_per_week: number | null;
  cardio: number | null;
  strength: number | null;
  coordination: number | null;
  bio: string | null;
}

function Scale({ name, value, low, high, label }: { name: string; value: number | null; low: string; high: string; label: string }) {
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
      <span>{label}</span>
      <div className="scale" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n}>
            <input type="radio" name={name} value={n} defaultChecked={value === n} />
            <span>{n}</span>
          </label>
        ))}
      </div>
      <div className="scale-legend">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </fieldset>
  );
}

export function ProfileForm({ me, sports, mine }: { me: Me; sports: SportLite[]; mine: US[] }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  const [, startSave] = useTransition();
  return (
    // onSubmit em vez de action: o React 19 reseta o form depois de uma action e o select
    // voltava para "Escolha". Assim o que a pessoa marcou continua na tela depois de salvar.
    <form
      className="stack"
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startSave(() => action(fd));
      }}
    >
      <section className="panel cut">
        <h2>Seu físico</h2>
        <p className="muted small" style={{ marginTop: -6, marginBottom: 16 }}>
          Esses dados viram seus atributos de velocidade, resistência, força, reflexo e altura. Vale para todos os esportes.
        </p>
        <div className="form-grid cols-3">
          <label className="field">
            <span>Altura (cm)</span>
            <input className="input" name="height_cm" type="number" inputMode="numeric" min={120} max={230} defaultValue={me.height_cm ?? ""} />
          </label>
          <label className="field">
            <span>Peso (kg)</span>
            <input className="input" name="weight_kg" type="number" inputMode="numeric" min={35} max={200} defaultValue={me.weight_kg ?? ""} />
          </label>
          <label className="field">
            <span>Ano de nascimento</span>
            <input className="input" name="birth_year" type="number" inputMode="numeric" min={1930} max={2015} defaultValue={me.birth_year ?? ""} />
          </label>
        </div>
        <div className="form-grid cols-2" style={{ marginTop: 16 }}>
          <label className="field">
            <span>Quantas vezes treina por semana</span>
            <select className="select" name="training_per_week" defaultValue={me.training_per_week ?? ""}>
              <option value="">Escolha</option>
              <option value="0">Não treino</option>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>{n}x por semana</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Frase de efeito (opcional)</span>
            <input className="input" name="bio" maxLength={160} defaultValue={me.bio ?? ""} placeholder="Ex.: No ping pong eu não perdoo" />
          </label>
        </div>
        <div className="form-grid cols-3" style={{ marginTop: 16 }}>
          <Scale name="cardio" label="Condicionamento (fôlego)" value={me.cardio} low="Canso rápido" high="Maratonista" />
          <Scale name="strength" label="Força" value={me.strength} low="Fraco" high="Muito forte" />
          <Scale name="coordination" label="Reflexo e coordenação" value={me.coordination} low="Desastrado" high="Ninja" />
        </div>
      </section>

      <section className="panel cut">
        <h2>Seu histórico em cada esporte</h2>
        <p className="muted small" style={{ marginTop: -6, marginBottom: 16 }}>
          Isso define técnica e experiência. Preencha só o que você pratica. Academia também conta e soma no overall geral.
        </p>
        <div className="stack" style={{ gap: 8 }}>
          {sports.map((sp) => {
            const us = mine.find((m) => m.sport_id === sp.id);
            return (
              <details key={sp.id} open={!!us} style={{ background: "var(--bg)", padding: "12px 14px" }}>
                <summary style={{ cursor: "pointer", fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                  <SportIcon name={sp.icon} width={18} height={18} style={{ color: sp.color }} />
                  {sp.name}
                  {us && <span className="small muted" style={{ fontWeight: 500 }}>preenchido</span>}
                </summary>
                <div className="form-grid cols-2" style={{ marginTop: 14 }}>
                  <label className="field">
                    <span>Há quantos anos pratica</span>
                    <input className="input" type="number" inputMode="numeric" min={0} max={60} name={`sp_${sp.id}_years`} defaultValue={us?.years ?? 0} />
                  </label>
                  <label className="field">
                    <span>Vezes por mês, hoje em dia</span>
                    <input className="input" type="number" inputMode="numeric" min={0} max={30} name={`sp_${sp.id}_per_month`} defaultValue={us?.per_month ?? 0} />
                  </label>
                  <Scale name={`sp_${sp.id}_level`} label="Seu nível" value={us?.level ?? 1} low="Iniciante" high="Craque" />
                  <label className="check" style={{ alignSelf: "center" }}>
                    <input type="checkbox" name={`sp_${sp.id}_competed`} defaultChecked={us?.competed} />
                    Já competi (campeonato, torneio ou prova)
                  </label>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      {state?.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      {state?.ok && <p className="alert alert-ok" role="status">{state.ok}</p>}
      <div>
        <button className="btn btn-lime" disabled={pending}>{pending ? "Salvando…" : "Salvar perfil"}</button>
      </div>
    </form>
  );
}

async function resize(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const size = 320;
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  const webp = canvas.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}

export function PhotoForm({ hasPhoto }: { hasPhoto: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [pending, start] = useTransition();
  const onFile = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ error: "Escolha um arquivo de imagem." });
    start(async () => {
      try {
        setMsg((await savePhoto(await resize(f))) ?? {});
      } catch {
        setMsg({ error: "Não deu para ler essa imagem. Tente outra foto." });
      }
    });
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row wrap-row">
        <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => input.current?.click()}>
          {pending ? "Enviando…" : hasPhoto ? "Trocar foto" : "Enviar foto"}
        </button>
        {hasPhoto && (
          <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => start(async () => setMsg((await removePhoto()) ?? {}))}>
            Remover foto
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      {msg?.error && <p className="alert alert-error" role="alert">{msg.error}</p>}
      {msg?.ok && <p className="small muted" role="status">{msg.ok}</p>}
    </div>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 12 }}>
      <label className="field">
        <span>Senha atual</span>
        <input className="input" name="current" type="password" autoComplete="current-password" required />
      </label>
      <label className="field">
        <span>Nova senha</span>
        <input className="input" name="next" type="password" autoComplete="new-password" minLength={6} required />
      </label>
      {state?.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      {state?.ok && <p className="alert alert-ok" role="status">{state.ok}</p>}
      <div>
        <button className="btn btn-ghost btn-sm" disabled={pending}>Trocar senha</button>
      </div>
    </form>
  );
}
