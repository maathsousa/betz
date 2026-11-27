import Link from "next/link";
import { notFound } from "next/navigation";
import { Board, PotBoard } from "@/components/Bolao";
import { Cartela } from "@/components/Cartela";
import { serialOf } from "@/components/Bilhete";
import { SportIcon } from "@/components/Icons";
import { Fighters, StatusTag, scoreText } from "@/components/Matchup";
import { getSession } from "@/lib/auth";
import { eventView, pointsOf, snapshot } from "@/lib/data";
import { fmtDate } from "@/lib/format";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = (await getSession())!;
  const s = await snapshot();
  const e = s.events.find((x) => x.id === id);
  if (!e || (e.status === "draft" && session.role !== "admin")) notFound();
  const v = eventView(s, e);
  const score = scoreText(v);
  const style = { "--sport": v.sport?.color } as React.CSSProperties;
  const player = session.role === "user";
  const mine = v.board.find((r) => r.ticket.user_id === session.uid);
  const settled = e.status === "settled";
  const showCartela = player && (v.isOpen || mine);

  const markets = v.markets.map((m) => ({
    id: m.id,
    label: m.label,
    // do menor para o maior: favorito primeiro, zebra no fim
    options: m.selections
      .map((o) => ({ id: o.id, label: o.label, points: pointsOf(s, o.id, o.odd), outcome: o.outcome }))
      .sort((a, b) => a.points - b.points),
  }));

  return (
    <>
      <p style={{ marginBottom: 14 }}>
        <Link href="/" className="link small">Voltar para os bolões</Link>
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
            Jogo {fmtDate(e.starts_at)}{e.location ? `, ${e.location}` : ""}. Cartelas até {fmtDate(e.closes_at)}.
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
        <p className="alert" style={{ marginTop: 16 }}>Bolão cancelado. A entrada de todo mundo foi devolvida.</p>
      )}

      <PotBoard v={v} />

      {showCartela ? (
        <Cartela
          eventId={e.id}
          markets={markets}
          initial={mine?.legs.map((l) => l.selection_id) ?? []}
          editable={v.isOpen}
          hasTicket={!!mine}
          bilhete={{
            serial: mine ? serialOf(mine.ticket.id) : "NOVO",
            owner: session.name,
            title: e.title,
            sport: v.sport?.name,
            when: fmtDate(e.starts_at),
            entry: mine?.ticket.stake ?? v.entry,
            pot: v.pool,
            state: mine ? mine.ticket.status : "draft",
            score: mine?.score,
            pos: mine?.pos,
            place: mine?.place,
            payout: mine?.ticket.payout,
          }}
        />
      ) : (
        <section className="rules cut">
          <h2>Como funciona</h2>
          <ul>
            <li>Todo mundo paga a mesma entrada, e ela vai para o pote.</li>
            <li>Na cartela, você marca um palpite por pergunta. Cada palpite vale pontos: favorito vale pouco, zebra vale muito.</li>
            <li>Ganha quem somar mais pontos. O 1º leva 80% do pote, o 2º leva 15% e o último leva 5% de consolação.</li>
            <li>Empate divide o prêmio. Se ninguém fizer ponto, a entrada volta para todos.</li>
          </ul>
          {!settled && !v.isOpen && player && <p className="small muted">As cartelas deste bolão já fecharam.</p>}
        </section>
      )}

      <div className="section-title">
        <h2>{settled ? "Classificação" : "Quem entrou"}</h2>
        {v.board.length > 0 && <span className="muted small">{v.board.length} {v.board.length === 1 ? "cartela" : "cartelas"}</span>}
      </div>
      <Board v={v} me={session.uid} />
    </>
  );
}
