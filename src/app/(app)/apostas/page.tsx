import Link from "next/link";
import { redirect } from "next/navigation";
import { Bilhete, serialOf } from "@/components/Bilhete";
import { getSession } from "@/lib/auth";
import { betStats, leaderboard, pointsOf, snapshot } from "@/lib/data";
import { fmtDate, money, signedMoney } from "@/lib/format";

export const metadata = { title: "Meus bilhetes | Betz" };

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
          <h1>Meus bilhetes</h1>
          <p className="muted">Suas cartelas, uma por bolão. Valores de brincadeira: o que conta é o lucro no ranking.</p>
        </div>
      </div>
      <div className="panel cut" style={{ marginBottom: 20 }}>
        <div className="row wrap-row" style={{ gap: 28 }}>
          <div className="stat">
            <span>Lucro</span>
            <b className={st.profit > 0 ? "win" : st.profit < 0 ? "loss" : undefined}>{signedMoney(st.profit)}</b>
          </div>
          <div className="stat">
            <span>Prêmios</span>
            <b>
              {st.hits}/{st.settled}
            </b>
          </div>
          <div className="stat">
            <span>Total apostado</span>
            <b>{money(st.staked)}</b>
          </div>
          <div className="stat">
            <span>Maior lucro num bolão</span>
            <b>{money(st.best)}</b>
          </div>
        </div>
      </div>
      <nav className="tabs" aria-label="Filtro">
        <Link href="/apostas" aria-current={!showDone ? "true" : undefined}>
          Em jogo ({st.open})
        </Link>
        <Link href="/apostas?ver=finalizadas" aria-current={showDone ? "true" : undefined}>
          Finalizadas
        </Link>
      </nav>
      {list.length === 0 ? (
        <div className="empty cut">
          <h3>{showDone ? "Nenhum bilhete finalizado ainda" : "Nenhum bilhete em jogo"}</h3>
          <p>
            {showDone
              ? "Quando o admin lançar os resultados, seus bilhetes aparecem aqui."
              : "Escolha um bolão e monte sua cartela."}
          </p>
          {!showDone && (
            <Link className="btn" href="/" style={{ marginTop: 16 }}>
              Ver bolões
            </Link>
          )}
        </div>
      ) : (
        <div className="bilhete-grid">
          {list.map((t) => {
            const legs = s.legs.filter((l) => l.ticket_id === t.id);
            const e = s.events.find((x) => x.id === legs[0]?.event_id);
            const row = e ? leaderboard(s, e).find((r) => r.ticket.id === t.id) : undefined;
            const sport = s.sports.find((x) => x.id === e?.sport_id);
            return (
              <Link key={t.id} href={e ? `/evento/${e.id}` : "/"} className="bilhete-link">
                <Bilhete
                  serial={serialOf(t.id)}
                  owner={session.name}
                  title={e?.title ?? legs[0]?.event_title ?? "Bolão"}
                  sport={sport?.name}
                  when={e ? fmtDate(e.starts_at) : ""}
                  picks={legs.map((l) => ({ id: l.id, market: l.market_label, label: l.label, points: pointsOf(s, l.selection_id, l.odd), outcome: l.outcome }))}
                  entry={t.stake}
                  state={t.status}
                  score={row?.score}
                  pos={row?.pos}
                  place={row?.place}
                  payout={t.payout}
                />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
