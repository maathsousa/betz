import Link from "next/link";
import type { EventView } from "@/lib/data";
import { fmtDate, money } from "@/lib/format";
import { Avatar } from "./Avatar";
import { Countdown } from "./Countdown";
import { SportIcon } from "./Icons";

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

