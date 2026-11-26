import Link from "next/link";
import { SportIcon } from "@/components/Icons";
import { eventView, snapshot, type EventView } from "@/lib/data";
import { fmtDate, money } from "@/lib/format";
import { scoreText } from "@/components/Matchup";

export const metadata = { title: "Painel | Betz" };

function Row({ v }: { v: EventView }) {
  return (
    <tr>
      <td>
        <span className="sport-tag" style={{ "--sport": v.sport?.color } as React.CSSProperties}>
          <SportIcon name={v.sport?.icon ?? "outro"} />
        </span>
      </td>
      <td>
        <Link className="link" href={`/admin/eventos/${v.event.id}`}>{v.event.title}</Link>
        <div className="small muted">{fmtDate(v.event.starts_at)}</div>
      </td>
      <td className="r">{v.bets.length}</td>
      <td className="r num" style={{ fontWeight: 800 }}>{money(v.pool)}</td>
      <td className="r">{scoreText(v) ?? ""}</td>
    </tr>
  );
}

function Group({ title, list, empty }: { title: string; list: EventView[]; empty: string }) {
  return (
    <section style={{ marginBottom: 28 }}>
      <div className="section-title"><h2>{title}</h2><span className="muted small">{list.length}</span></div>
      {list.length === 0 ? (
        <p className="muted small">{empty}</p>
      ) : (
        <div className="panel cut table-scroll" style={{ padding: 8 }}>
          <table className="table">
            <thead>
              <tr><th style={{ width: 30 }} /><th>Jogo</th><th className="r">Bilhetes</th><th className="r">Em jogo</th><th className="r">Resultado</th></tr>
            </thead>
            <tbody>{list.map((v) => <Row key={v.event.id} v={v} />)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function Page() {
  const s = await snapshot();
  const views = s.events.map((e) => eventView(s, e));
  const by = (fn: (v: EventView) => boolean, desc = false) =>
    views.filter(fn).sort((a, b) => (desc ? -1 : 1) * a.event.starts_at.localeCompare(b.event.starts_at));
  const drafts = by((v) => v.event.status === "draft");
  const open = by((v) => v.isOpen);
  const waiting = by((v) => v.event.status === "open" && !v.isOpen);
  const done = by((v) => v.event.status === "settled" || v.event.status === "cancelled", true).slice(0, 20);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Jogos</h1>
          <p className="muted">Monte o confronto, confira as odds, publique e, no fim, lance o resultado.</p>
        </div>
        <Link className="btn btn-lime" href="/admin/eventos/novo">Novo jogo</Link>
      </div>
      <Group title="Esperando resultado" list={waiting} empty="Nenhum jogo com apostas fechadas esperando resultado." />
      <Group title="Apostas abertas" list={open} empty="Nenhum jogo aberto." />
      <Group title="Rascunhos" list={drafts} empty="Nenhum rascunho. Jogos novos começam aqui para você revisar as odds." />
      <Group title="Finalizados" list={done} empty="Nada finalizado ainda." />
    </>
  );
}
