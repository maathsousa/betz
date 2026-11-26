import Link from "next/link";
import type { EventView } from "@/lib/data";
import type { Market, Selection } from "@/lib/types";
import { fmtDate, money } from "@/lib/format";
import { Avatar } from "./Avatar";
import { Countdown } from "./Countdown";
import { SportIcon } from "./Icons";
import { OddButton, type SlipLeg } from "./Slip";

export function toLeg(v: EventView, m: Market, sel: Selection, maxStake: number): SlipLeg {
  return {
    selectionId: sel.id,
    eventId: v.event.id,
    marketId: m.id,
    label: sel.label,
    marketLabel: m.label,
    eventTitle: v.event.title,
    odd: sel.odd,
    maxStake: v.event.max_stake ?? maxStake,
  };
}

/** Rótulo curto para o botão de odd embaixo do confronto. */
function shortLabel(v: EventView, key: string, label: string) {
  if (key === "draw") return "Empate";
  const i = v.sides.findIndex((x) => x.id === key);
  const side = v.sides[i];
  if (!side || side.people.length <= 1 || v.sides.length !== 2) return label;
  return i === 0 ? "Time A" : "Time B";
}

export function StatusTag({ v }: { v: EventView }) {
  const e = v.event;
  if (e.status === "settled") return <span className="status">Finalizado</span>;
  if (e.status === "cancelled") return <span className="status">Cancelado</span>;
  if (e.status === "draft") return <span className="status">Rascunho</span>;
  if (v.isOpen) return <Countdown to={e.closes_at} />;
  return <span className="status">Apostas encerradas</span>;
}

export function scoreText(v: EventView) {
  const r = v.event.result;
  if (!r) return null;
  if (r.type === "score") return `${r.a} x ${r.b}`;
  if (r.type === "winner") return r.winner === "draw" ? "Empate" : `Venceu: ${v.sides.find((s) => s.id === r.winner)?.label ?? ""}`;
  const first = v.sides.find((s) => s.id === r.order[0]);
  return first ? `1º ${first.label}` : null;
}

export function Fighters({ v, big = false }: { v: EventView; big?: boolean }) {
  const color = v.sport?.color;
  if (v.sides.length !== 2) {
    const ranked = [...v.sides].sort((a, b) => b.ovr - a.ovr);
    const order = v.event.result?.type === "order" ? v.event.result.order : null;
    const list = order ? order.map((id) => v.sides.find((s) => s.id === id)!).filter(Boolean) : ranked;
    return (
      <div className="multi-list">
        {list.map((s, i) => (
          <div className="multi-item" key={s.id}>
            <span className="pos">{i + 1}</span>
            <span className="avatars">
              {s.people.slice(0, 3).map((p) => <Avatar key={p.id} user={p} size={32} color={color} />)}
            </span>
            <span className="fighter-name">{s.label}</span>
            <span className="ovr-sm" title="Overall">{s.ovr}</span>
          </div>
        ))}
      </div>
    );
  }
  const size = big ? 64 : 44;
  return (
    <div className="matchup-body" style={big ? { minHeight: 170 } : undefined}>
      {v.sides.map((s, i) => (
        <div className={`fighter${i === 1 ? " right" : ""}`} key={s.id}>
          <div className="fighter-top">
            <span className="avatars">
              {s.people.slice(0, 4).map((p) => <Avatar key={p.id} user={p} size={size} color={color} />)}
            </span>
          </div>
          <div>
            <div className="fighter-name">{s.label}</div>
            {s.people.length > 1 && <div className="fighter-team">{s.people.map((p) => p.name.split(" ")[0]).join(", ")}</div>}
          </div>
          <div className="ovr">
            <b style={big ? { fontSize: 76 } : undefined}>{s.ovr}</b>
            <span>OVR</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function MatchupCard({ v, maxStake }: { v: EventView; maxStake: number }) {
  const winner = v.markets.find((m) => m.kind === "winner");
  const style = { "--sport": v.sport?.color } as React.CSSProperties;
  const score = scoreText(v);
  const extra = v.markets.length - 1;
  return (
    <article className="matchup cut" style={style}>
      <Link href={`/evento/${v.event.id}`} style={{ display: "block" }}>
        <div className="matchup-head">
          <span className="sport-tag">
            <SportIcon name={v.sport?.icon ?? "outro"} />
            {v.sport?.name}
          </span>
          <StatusTag v={v} />
        </div>
        <div className="matchup-head" style={{ paddingTop: 6 }}>
          <span className="muted small">{fmtDate(v.event.starts_at)}{v.event.location ? `, ${v.event.location}` : ""}</span>
          {score ? (
            <span className="num" style={{ fontWeight: 900, fontSize: 18 }}>{score}</span>
          ) : v.pool > 0 ? (
            <span className="small" style={{ fontWeight: 700 }}>Pote <span className="num">{money(v.pool)}</span></span>
          ) : null}
        </div>
        <Fighters v={v} />
      </Link>
      {winner && v.sides.length <= 3 && (
        <div className="odds-row">
          {winner.selections.map((sel) => (
            <OddButton
              key={sel.id}
              leg={toLeg(v, winner, sel, maxStake)}
              disabled={!v.isOpen}
              outcome={sel.outcome}
              baseOdd={sel.base_odd}
              display={shortLabel(v, sel.key, sel.label)}
            />
          ))}
        </div>
      )}
      {(extra > 0 || v.sides.length > 3) && (
        <div style={{ padding: "0 18px 16px", marginTop: winner && v.sides.length <= 3 ? -6 : 0 }}>
          <Link className="link small" href={`/evento/${v.event.id}`}>
            {v.sides.length > 3 ? "Ver odds de todos os competidores" : `Mais ${extra} ${extra === 1 ? "mercado" : "mercados"}: placar, totais e mais`}
          </Link>
        </div>
      )}
    </article>
  );
}
