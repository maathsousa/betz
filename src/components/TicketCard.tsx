import Link from "next/link";
import type { Leg, Ticket } from "@/lib/types";
import { fmtDate, fmtOdd, money } from "@/lib/format";

const STATUS = { pending: "Em aberto", won: "Ganhou", lost: "Perdeu", void: "Devolvida" } as const;

export function TicketCard({ ticket, legs, prize }: { ticket: Ticket; legs: Leg[]; prize: number }) {
  return (
    <article className="ticket cut">
      <div className="row between">
        <span className="small muted">
          {legs.length > 1 ? `Combinada, ${legs.length} opções` : "Simples"}, {fmtDate(ticket.created_at)}
        </span>
        <span className={`pill ${ticket.status}`}>{STATUS[ticket.status]}</span>
      </div>
      <div className="ticket-legs">
        {legs.map((l) => (
          <div className="ticket-leg" key={l.id}>
            <div>
              <b>{l.label}</b>{" "}
              {l.outcome && (
                <span className={`small ${l.outcome === "won" ? "win" : l.outcome === "lost" ? "loss" : "muted"}`}>
                  {l.outcome === "won" ? "acertou" : l.outcome === "lost" ? "errou" : "anulada"}
                </span>
              )}
              <div className="small muted">
                {l.market_label},{" "}
                <Link className="link" href={`/evento/${l.event_id}`}>
                  {l.event_title}
                </Link>
              </div>
            </div>
            <span className="num" style={{ fontWeight: 900, fontSize: 20 }}>{fmtOdd(l.odd)}</span>
          </div>
        ))}
      </div>
      <div className="ticket-foot">
        <div className="stat">
          <span>Apostou</span>
          <b style={{ fontSize: 22 }}>{money(ticket.stake)}</b>
        </div>
        <div className="stat">
          <span>Odd</span>
          <b style={{ fontSize: 22 }}>{fmtOdd(ticket.odd)}</b>
        </div>
        <div className="stat">
          <span>{ticket.status === "pending" ? "Leva até" : ticket.status === "void" ? "Devolvido" : "Prêmio"}</span>
          <b
            style={{ fontSize: 22 }}
            className={ticket.status === "won" ? "win" : ticket.status === "lost" ? "loss" : undefined}
          >
            {money(ticket.status === "pending" ? prize : ticket.payout)}
          </b>
        </div>
      </div>
      {ticket.status === "pending" && (
        <p className="small muted" style={{ marginTop: 10 }}>
          O prêmio sai do pote do jogo e muda conforme mais gente aposta e acerta.
        </p>
      )}
      {ticket.status === "void" && (
        <p className="small muted" style={{ marginTop: 10 }}>Ninguém acertou ou o jogo foi cancelado: o valor voltou inteiro.</p>
      )}
    </article>
  );
}
