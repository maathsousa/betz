import Link from "next/link";
import { snapshot } from "@/lib/data";
import { fmtDate, fmtOdd, money } from "@/lib/format";

export const metadata = { title: "Apostas | Betz" };

const STATUS = { pending: "Em aberto", won: "Ganhou", lost: "Perdeu", void: "Anulada" } as const;

export default async function Page() {
  const s = await snapshot();
  const tickets = [...s.tickets].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const total = tickets.reduce((a, t) => a + t.stake, 0);
  const paid = tickets.filter((t) => t.status === "won").reduce((a, t) => a + t.payout, 0);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Apostas</h1>
          <p className="muted">Todos os bilhetes, do mais novo ao mais antigo.</p>
        </div>
      </div>
      <div className="panel cut" style={{ marginBottom: 20 }}>
        <div className="row wrap-row" style={{ gap: 28 }}>
          <div className="stat"><span>Bilhetes</span><b>{tickets.length}</b></div>
          <div className="stat"><span>Total apostado</span><b>{money(total)}</b></div>
          <div className="stat"><span>Total pago</span><b>{money(paid)}</b></div>
        </div>
      </div>
      {tickets.length === 0 ? (
        <div className="empty cut"><h3>Nenhuma aposta ainda</h3><p>Publique um jogo para a galera começar.</p></div>
      ) : (
        <div className="panel cut table-scroll" style={{ padding: 8 }}>
          <table className="table">
            <thead>
              <tr><th>Quem</th><th>Aposta</th><th className="r">Odd</th><th className="r">Valor</th><th className="r">Situação</th></tr>
            </thead>
            <tbody>
              {tickets.map((t) => {
                const u = s.users.find((x) => x.id === t.user_id);
                const legs = s.legs.filter((l) => l.ticket_id === t.id);
                return (
                  <tr key={t.id}>
                    <td>
                      {u?.name ?? "Removido"}
                      <div className="small muted">{fmtDate(t.created_at)}</div>
                    </td>
                    <td>
                      {legs.map((l) => (
                        <div key={l.id}>
                          {l.label} <span className="small muted">({l.market_label}, <Link className="link" href={`/admin/eventos/${l.event_id}`}>{l.event_title}</Link>)</span>
                        </div>
                      ))}
                    </td>
                    <td className="r num">{fmtOdd(t.odd)}</td>
                    <td className="r num" style={{ fontWeight: 800 }}>{money(t.stake)}</td>
                    <td className="r">
                      <span className={`pill ${t.status}`}>{STATUS[t.status]}</span>
                      {t.status === "won" && <div className="small win">{money(t.payout)}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
