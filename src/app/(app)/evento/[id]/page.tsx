import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { SportIcon } from "@/components/Icons";
import { Fighters, StatusTag, scoreText, toLeg } from "@/components/Matchup";
import { OddButton } from "@/components/Slip";
import { getSession } from "@/lib/auth";
import { eventView, snapshot } from "@/lib/data";
import { fmtDate, fmtOdd, money } from "@/lib/format";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = (await getSession())!;
  const s = await snapshot();
  const e = s.events.find((x) => x.id === id);
  if (!e || (e.status === "draft" && session.role !== "admin")) notFound();
  const v = eventView(s, e);
  const score = scoreText(v);
  const style = { "--sport": v.sport?.color } as React.CSSProperties;

  return (
    <>
      <p style={{ marginBottom: 14 }}>
        <Link href="/" className="link small">Voltar para os jogos</Link>
      </p>
      <section className="matchup cut" style={style}>
        <div className="matchup-head">
          <span className="sport-tag">
            <SportIcon name={v.sport?.icon ?? "outro"} />
            {v.sport?.name}
          </span>
          <StatusTag v={v} />
        </div>
        <div style={{ padding: "10px 18px 0" }}>
          <h1 style={{ fontSize: "clamp(1.8rem, 5vw, 2.6rem)" }}>{e.title}</h1>
          <p className="muted small" style={{ marginTop: 6 }}>
            Jogo {fmtDate(e.starts_at)}{e.location ? `, ${e.location}` : ""}. Apostas até {fmtDate(e.closes_at)}.
          </p>
        </div>
        <Fighters v={v} big />
        {score && (
          <div style={{ padding: "0 18px 18px" }}>
            <span className="display" style={{ fontSize: 40 }}>{score}</span>
          </div>
        )}
      </section>

      {session.role === "admin" && (
        <p style={{ marginTop: 12 }}>
          <Link className="btn btn-ghost btn-sm" href={`/admin/eventos/${e.id}`}>Gerenciar no painel</Link>
        </p>
      )}

      {e.status === "cancelled" && (
        <p className="alert" style={{ marginTop: 16 }}>Jogo cancelado. Todas as apostas foram anuladas e o valor volta inteiro.</p>
      )}

      <section className="pot cut" style={style}>
        <div>
          <span className="small muted">Pote do jogo</span>
          <b className="num">{money(v.pool)}</b>
        </div>
        <p className="small">
          {e.status === "settled"
            ? "O pote foi dividido entre quem acertou, na proporção valor x odd."
            : "Tudo o que for apostado aqui vira um pote só. No fim, ele é dividido entre quem acertar, na proporção valor x odd: odd alta vale uma fatia maior. Se ninguém acertar, todo mundo recebe de volta."}
        </p>
      </section>

      <div className="section-title">
        <h2>Mercados</h2>
        {v.isOpen && <span className="muted small">Junte opções de mercados diferentes para fazer uma combinada</span>}
      </div>
      <div className="stack" style={{ gap: 10 }}>
        {v.markets.map((m) => (
          <section className="market cut" key={m.id}>
            <h3>{m.label}</h3>
            <div className={`market-grid${m.selections.length === 2 ? " two" : m.selections.length === 3 ? " three" : ""}`}>
              {m.selections.map((sel) => (
                <OddButton
                  key={sel.id}
                  leg={toLeg(v, m, sel, s.settings.max_stake)}
                  disabled={!v.isOpen}
                  outcome={sel.outcome}
                  baseOdd={sel.base_odd}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="section-title">
        <h2>Quem apostou</h2>
        {v.bets.length > 0 && <span className="muted small">{v.bets.length} {v.bets.length === 1 ? "bilhete" : "bilhetes"}</span>}
      </div>
      {v.bets.length === 0 ? (
        <div className="empty cut">
          <h3>Ninguém apostou ainda</h3>
          <p>{v.isOpen ? "Seja o primeiro a cravar." : "As apostas deste jogo estão fechadas."}</p>
        </div>
      ) : (
        <div className="feed">
          {v.bets.map(({ ticket, legs, user, prize }) => (
            <div className="feed-item" key={ticket.id}>
              {user ? <Avatar user={user} size={32} /> : <span />}
              <div>
                <b>{user?.name ?? "Ex-participante"}</b>{" "}
                <span className="muted">{legs.length > 1 ? `combinada de ${legs.length}, odd ${fmtOdd(ticket.odd)}` : `odd ${fmtOdd(ticket.odd)}`}</span>
                {legs.map((l) => (
                  <div className="small muted" key={l.id}>
                    <span className={l.outcome === "won" ? "win" : l.outcome === "lost" ? "loss" : undefined}>{l.label}</span>, {l.market_label}
                  </div>
                ))}
              </div>
              <div style={{ textAlign: "right" }}>
                <span className="num" style={{ fontWeight: 800, fontSize: 18 }}>{money(ticket.stake)}</span>
                {ticket.status === "pending" && <div className="small muted">leva até {money(prize)}</div>}
                {ticket.status === "won" && <div className="small win">levou {money(ticket.payout)}</div>}
                {ticket.status === "lost" && <div className="small loss">perdeu</div>}
                {ticket.status === "void" && <div className="small muted">devolvido</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
