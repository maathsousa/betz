import Link from "next/link";
import type { BoardRow, EventView } from "@/lib/data";
import { prizeTable } from "@/lib/data";
import { fmtDate, money, moneyShort } from "@/lib/format";
import { Avatar } from "./Avatar";
import { SportIcon } from "./Icons";
import { StatusTag, scoreText } from "./Matchup";

/** Pote grande e a escada de prêmios: 80% / 15% / 5%. */
export function PotBoard({ v, compact = false }: { v: EventView; compact?: boolean }) {
  const prizes = prizeTable(v.pool);
  const n = v.board.length;
  return (
    <div className={`potboard${compact ? " compact" : ""}`}>
      <div className="potboard-pot">
        <span>Pote</span>
        <b className="num">{moneyShort(v.pool)}</b>
        <small>
          {n} {n === 1 ? "cartela" : "cartelas"} de {money(v.entry)}
        </small>
      </div>
      <ol className="ladder" aria-label="Divisão do prêmio">
        <li className="l1">
          <span>1º lugar</span>
          <b className="num">{money(prizes.first)}</b>
          <small>80%</small>
        </li>
        <li className="l2">
          <span>2º lugar</span>
          <b className="num">{money(prizes.second)}</b>
          <small>15%</small>
        </li>
        <li className="l3">
          <span>Lanterna</span>
          <b className="num">{money(prizes.last)}</b>
          <small>5%</small>
        </li>
      </ol>
    </div>
  );
}

/** Card de um bolão na tela inicial. */
export function BolaoCard({ v, mine }: { v: EventView; mine: boolean }) {
  const style = { "--sport": v.sport?.color } as React.CSSProperties;
  const people = v.sides.flatMap((s) => s.people);
  const score = scoreText(v);
  // carimbo no canhoto para não confundir bolão encerrado com bolão aberto
  const stamp =
    v.event.status === "cancelled" ? { text: "Cancelado", tone: "miss" } : v.event.status === "settled" ? { text: "Pago", tone: "gold" } : null;
  const label = v.isOpen ? (mine ? "Ver ou editar minha cartela" : "Montar cartela") : v.event.status === "settled" ? "Ver resultado" : "Ver bolão";
  return (
    <Link href={`/evento/${v.event.id}`} className={`bolao-card${stamp ? " is-done" : ""}`} style={style}>
      <div className="bolao-main">
        <div className="row between">
          <span className="sport-tag">
            <SportIcon name={v.sport?.icon ?? "outro"} />
            {v.sport?.name}
          </span>
          <StatusTag v={v} />
        </div>
        <h3>{v.event.title}</h3>
        <p className="small muted">
          {fmtDate(v.event.starts_at)}
          {v.event.location ? `, ${v.event.location}` : ""}
        </p>
        <div className="bolao-people">
          <span className="avatars">
            {people.slice(0, 6).map((p) => <Avatar key={p.id} user={p} size={28} color={v.sport?.color} />)}
          </span>
          <span className="small">
            {v.sides.length === 2 ? `${v.sides[0].label} x ${v.sides[1].label}` : `${v.sides.length} competidores`}
          </span>
        </div>
        {score && <p className="bolao-score num">{score}</p>}
      </div>
      <div className="bolao-stub">
        <span className="small">Pote</span>
        <b className="num">{moneyShort(v.pool)}</b>
        <span className="small">{v.board.length} {v.board.length === 1 ? "cartela" : "cartelas"}</span>
        {stamp ? (
          <span className={`stub-stamp stamp-${stamp.tone}`}>{stamp.text}</span>
        ) : (
          <span className={`bolao-cta${mine ? " mine" : ""}`}>{mine && v.isOpen ? "Você está dentro" : label}</span>
        )}
      </div>
    </Link>
  );
}

const PLACE = { first: "1º", second: "2º", last: "Lanterna" } as const;

/** Classificação depois do resultado; antes, a lista de quem entrou (palpites escondidos). */
export function Board({ v, me }: { v: EventView; me?: string }) {
  const settled = v.event.status === "settled";
  if (!v.board.length)
    return (
      <div className="empty cut">
        <h3>Ninguém entrou ainda</h3>
        <p>{v.isOpen ? "Monte a primeira cartela e puxe a fila." : "Este bolão fechou sem cartelas."}</p>
      </div>
    );
  return (
    <ol className={`board${settled ? " settled" : ""}`}>
      {v.board.map((r: BoardRow, i) => (
        <li key={r.ticket.id} className={`${r.place ? `is-${r.place}` : ""}${r.ticket.user_id === me ? " is-me" : ""}`}>
          <span className="board-pos num">{settled ? (r.pos ?? i + 1) : i + 1}</span>
          {r.user ? <Avatar user={r.user} size={34} /> : <span />}
          <div className="board-who">
            <b>{r.user?.name ?? "Ex-participante"}</b>
            <span className="small muted">
              {settled
                ? `${r.hits} de ${r.legs.length} ${r.legs.length === 1 ? "acerto" : "acertos"}`
                : v.isOpen
                  ? "Cartela feita. Os palpites aparecem quando fechar."
                  : r.legs.map((l) => l.label).join(", ")}
            </span>
          </div>
          {settled ? (
            <span className="board-score">
              <b className="num">{r.score}</b>
              <small>pts</small>
            </span>
          ) : v.isOpen ? (
            <span className="board-score">
              <b className="num">{r.legs.length}</b>
              <small>{r.legs.length === 1 ? "palpite" : "palpites"}</small>
            </span>
          ) : (
            <span className="board-score">
              <b className="num">{r.max}</b>
              <small>pts possíveis</small>
            </span>
          )}
          {settled && (
            <span className="board-prize">
              {r.place && <span className={`tag tag-${r.place}`}>{PLACE[r.place]}</span>}
              <b className="num">{r.ticket.payout ? money(r.ticket.payout) : "–"}</b>
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
