import type { Outcome, Place } from "@/lib/odds";
import { money } from "@/lib/format";

export interface BilhetePick {
  id: string;
  market: string;
  label: string;
  points: number;
  outcome?: Outcome;
}

export type BilheteState = "draft" | "pending" | "won" | "lost" | "void";

const STAMP: Record<string, { text: string; tone: string }> = {
  first: { text: "1º lugar", tone: "gold" },
  second: { text: "2º lugar", tone: "silver" },
  last: { text: "Lanterna", tone: "lantern" },
  lost: { text: "Não foi dessa vez", tone: "miss" },
  void: { text: "Devolvido", tone: "miss" },
};

/** Código de barras desenhado a partir do número do bilhete: cada caractere vira barras. */
function Barcode({ code }: { code: string }) {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of code.replace(/[^0-9a-z]/gi, "").toUpperCase()) {
    const n = parseInt(ch, 36);
    for (const w of [1 + (n % 3), 1 + ((n >> 1) % 2), 1 + ((n >> 2) % 3)]) {
      bars.push({ x, w });
      x += w + 1 + (n % 2);
    }
  }
  return (
    <svg className="barcode" viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((b, i) => <rect key={i} x={b.x} y={0} width={b.w} height={30} />)}
    </svg>
  );
}

export function Bilhete({
  serial,
  owner,
  title,
  sport,
  when,
  picks,
  entry,
  state,
  score,
  pos,
  place,
  payout,
  pot,
  emptyHint = "Marque os palpites na cartela. Eles aparecem aqui.",
  children,
}: {
  serial: string;
  owner: string;
  title: string;
  sport?: string;
  when: string;
  picks: BilhetePick[];
  entry: number;
  state: BilheteState;
  score?: number | null;
  pos?: number | null;
  place?: Place;
  payout?: number;
  pot?: number;
  emptyHint?: string;
  children?: React.ReactNode;
}) {
  const max = picks.reduce((a, p) => a + p.points, 0);
  const settled = state === "won" || state === "lost" || state === "void";
  const stamp = settled ? (state === "won" && place ? STAMP[place] : STAMP[state === "won" ? "first" : state]) : null;
  return (
    <article className={`bilhete${state === "draft" ? " is-draft" : ""}`} aria-label={`Bilhete de ${owner}`}>
      <header className="bilhete-head">
        <span className="bilhete-brand">Bolão Betz</span>
        <span className="bilhete-serial">Nº {serial}</span>
      </header>
      <div className="bilhete-meta">
        <b>{title}</b>
        <span>{[sport, when].filter(Boolean).join(", ")}</span>
        <span>Apostador: {owner}</span>
      </div>

      <div className="bilhete-rule" />

      {picks.length === 0 ? (
        <p className="bilhete-empty">{emptyHint}</p>
      ) : (
        <ol className="bilhete-picks">
          {picks.map((p) => (
            <li key={p.id} className={p.outcome ? `is-${p.outcome}` : undefined}>
              <span className="bilhete-q">{p.market}</span>
              <span className="bilhete-line">
                <b>{p.label}</b>
                <i aria-hidden="true" />
                <span className="bilhete-pts">
                  {p.outcome === "won" ? "+" : ""}
                  {p.points}
                </span>
              </span>
              {p.outcome && (
                <span className="bilhete-res">{p.outcome === "won" ? "acertou" : p.outcome === "lost" ? "errou" : "anulado"}</span>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="bilhete-rule" />

      <dl className="bilhete-sum">
        <div>
          <dt>Palpites</dt>
          <dd>{picks.length}</dd>
        </div>
        <div>
          <dt>{settled && score != null ? "Pontos feitos" : "Pontos se acertar tudo"}</dt>
          <dd className="big">{settled && score != null ? score : max}</dd>
        </div>
        <div>
          <dt>Entrada</dt>
          <dd>{money(entry)}</dd>
        </div>
        {pot != null && !settled && (
          <div>
            <dt>Pote agora</dt>
            <dd>{money(pot)}</dd>
          </div>
        )}
        {settled && pos != null && state !== "void" && (
          <div>
            <dt>Colocação</dt>
            <dd>{pos}º</dd>
          </div>
        )}
        {settled && (
          <div>
            <dt>{state === "void" ? "Devolvido" : "Prêmio"}</dt>
            <dd className={payout ? "big" : undefined}>{money(payout ?? 0)}</dd>
          </div>
        )}
      </dl>

      {children && <div className="bilhete-actions">{children}</div>}

      <footer className="bilhete-foot">
        <Barcode code={serial} />
        <span>Guarde este bilhete. Valor de brincadeira.</span>
      </footer>

      {stamp && (
        <span className={`stamp stamp-${stamp.tone}`} aria-label={stamp.text}>
          {stamp.text}
        </span>
      )}
    </article>
  );
}

/** Número curto e legível a partir do id. */
export const serialOf = (id: string) => id.replace(/-/g, "").slice(0, 8).toUpperCase();
