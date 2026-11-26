"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, register } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="stack">
      <label className="field">
        <span>Nome</span>
        <input className="input" name="name" autoComplete="username" required autoFocus />
      </label>
      <label className="field">
        <span>Senha</span>
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </label>
      {state?.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      <button className="btn btn-lime btn-block" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
      <p className="small muted">
        Primeira vez? <Link className="link" href="/cadastro">Crie sua conta</Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  return (
    <form action={action} className="stack">
      <label className="field">
        <span>Nome</span>
        <input className="input" name="name" autoComplete="nickname" maxLength={40} required autoFocus />
        <small>É como você aparece nos jogos e no ranking.</small>
      </label>
      <label className="field">
        <span>Senha</span>
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={6} required />
      </label>
      <label className="field">
        <span>Repita a senha</span>
        <input className="input" name="confirm" type="password" autoComplete="new-password" minLength={6} required />
      </label>
      {state?.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      <button className="btn btn-lime btn-block" disabled={pending}>{pending ? "Criando…" : "Criar conta"}</button>
      <p className="small muted">
        Já tem conta? <Link className="link" href="/entrar">Entrar</Link>
      </p>
    </form>
  );
}
