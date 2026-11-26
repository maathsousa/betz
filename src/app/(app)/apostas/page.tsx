import Link from "next/link";
import { redirect } from "next/navigation";
import { TicketCard } from "@/components/TicketCard";
import { getSession } from "@/lib/auth";
import { betStats, snapshot, ticketPrize } from "@/lib/data";
import { money, signedMoney } from "@/lib/format";

export const metadata = { title: "Minhas apostas | Betz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const session = (await getSession())!;
  if (session.role === "admin") redirect("/admin/apostas");
  const s = await snapshot();
  const st = betStats(s, session.uid);
  const mine = s.tickets
    .filter((t) => t.user_id === session.uid)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const showDone = ver === "finalizadas";
  const list = mine.filter((t) => (showDone ? t.status !== "pending" : t.status === "pending"));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Minhas apostas</h1>
          <p className="muted">Valores de brincadeira. O que conta é o lucro no ranking.</p>
        </div>
      </div>
      <div className="panel cut" style={{ marginBottom: 20 }}>
        <div className="row wrap-row" style={{ gap: 28 }}>
          <div className="stat">
            <span>Lucro</span>
            <b className={st.profit > 0 ? "win" : st.profit < 0 ? "loss" : undefined}>{signedMoney(st.profit)}</b>
          </div>
          <div className="stat">
            <span>Acertos</span>
            <b>
              {st.hits}/{st.settled}
            </b>
          </div>
          <div className="stat">
            <span>Total apostado</span>
            <b>{money(st.staked)}</b>
          </div>
          <div className="stat">
            <span>Maior lucro num bilhete</span>
            <b>{money(st.best)}</b>
          </div>
        </div>
      </div>
      <nav className="tabs" aria-label="Filtro">
        <Link href="/apostas" aria-current={!showDone ? "true" : undefined}>
          Em aberto ({st.open})
        </Link>
        <Link href="/apostas?ver=finalizadas" aria-current={showDone ? "true" : undefined}>
          Finalizadas
        </Link>
      </nav>
      {list.length === 0 ? (
        <div className="empty cut">
          <h3>{showDone ? "Nenhuma aposta finalizada ainda" : "Nenhuma aposta em aberto"}</h3>
          <p>
            {showDone
              ? "Quando o admin lançar os resultados, seus bilhetes aparecem aqui."
              : "Escolha um jogo e toque numa odd."}
          </p>
          {!showDone && (
            <Link className="btn" href="/" style={{ marginTop: 16 }}>
              Ver jogos
            </Link>
          )}
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {list.map((t) => (
            <TicketCard key={t.id} ticket={t} legs={s.legs.filter((l) => l.ticket_id === t.id)} prize={t.status === "pending" ? ticketPrize(s, t) : t.payout} />
          ))}
        </div>
      )}
    </>
  );
}
