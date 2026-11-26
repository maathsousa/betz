import { Wordmark, Z_BOTTOM, Z_TOP } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-art" aria-hidden="true">
        <svg className="giant" viewBox="300 274 394 446">
          <path d={Z_TOP} />
          <path d={Z_BOTTOM} />
        </svg>
        <span className="wordmark" style={{ color: "#fff" }}>NETZ</span>
        <div className="stack" style={{ gap: 20 }}>
          <h1>Aposta na quadra, resenha no escritório.</h1>
          <p>Futebol, vôlei, ping pong, corrida e o que mais rolar entre a galera. Valores de mentira, provocação de verdade.</p>
        </div>
      </section>
      <section className="auth-form">
        <div>
          <div className="row between">
            <Wordmark />
            <ThemeToggle />
          </div>
          <h2 style={{ marginBottom: 20 }}>{title}</h2>
          {children}
        </div>
      </section>
    </main>
  );
}
