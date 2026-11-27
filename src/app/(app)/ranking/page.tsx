import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { SportIcon } from "@/components/Icons";
import { athleteRecord, betStats, generalOf, ovrOf, snapshot } from "@/lib/data";
import { signedMoney } from "@/lib/format";
import { DragScroll } from "@/components/DragScroll";

export const metadata = { title: "Ranking | Betz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; esporte?: string }> }) {
  const { tab, esporte } = await searchParams;
  const s = await snapshot();
  const users = s.users.filter((u) => !u.blocked);
  const bets = tab !== "overall";
  const sports = s.sports.filter((x) => x.active);
  const sport = sports.find((x) => x.id === esporte);

  const betRows = users
    .map((u) => ({ u, st: betStats(s, u.id) }))
    .filter((r) => r.st.settled > 0 || r.st.open > 0)
    .sort((a, b) => b.st.profit - a.st.profit || b.st.hits - a.st.hits);

  const ovrRows = users
    .map((u) => {
      const rec = athleteRecord(s, u.id, sport?.id);
      if (sport) return { u, ovr: ovrOf(s, u, sport), rec, note: null as string | null };
      const g = generalOf(s, u);
      return { u, ovr: g.ovr, rec, note: g.sports ? `${g.sports} ${g.sports === 1 ? "esporte" : "esportes"}` : "sem esporte preenchido" };
    })
    .sort((a, b) => b.ovr - a.ovr);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ranking</h1>
          <p className="muted">
            {bets
              ? "Quem mais lucrou apostando. Empate desempata por acertos."
              : sport
                ? `Os mais fortes no ${sport.name.toLowerCase()}, pelo overall.`
                : "Overall geral: condicionamento físico mais os melhores esportes de cada um, academia inclusa."}
          </p>
        </div>
      </div>
      <nav className="tabs" aria-label="Tipo de ranking">
        <Link href="/ranking" aria-current={bets ? "true" : undefined}>
          Apostadores
        </Link>
        <Link href="/ranking?tab=overall" aria-current={!bets ? "true" : undefined}>
          Atletas
        </Link>
      </nav>

      {bets ? (
        betRows.length === 0 ? (
          <div className="empty cut">
            <h3>Ninguém apostou ainda</h3>
            <p>O ranking aparece depois das primeiras apostas.</p>
          </div>
        ) : (
          <div>
            {betRows.map(({ u, st }, i) => {
              const first = i === 0 && st.profit > 0;
              return (
                <Link
                  href={`/atleta/${u.id}`}
                  key={u.id}
                  className={`rank-row${first ? " first" : ""}${i < 3 ? " top" : ""}`}
                >
                  <span className="pos">{i + 1}</span>
                  <Avatar user={u} size={40} />
                  <div>
                    <b>{u.name}</b>
                    <div className="small muted">
                      {st.hits} de {st.settled} acertos{st.open ? `, ${st.open} em aberto` : ""}
                    </div>
                  </div>
                  <span className={`big ${first ? "" : st.profit > 0 ? "win" : st.profit < 0 ? "loss" : ""}`}>
                    {signedMoney(st.profit)}
                  </span>
                </Link>
              );
            })}
          </div>
        )
      ) : (
        <>
          <DragScroll className="filters" aria-label="Esporte">
            <Link href="/ranking?tab=overall" aria-current={!sport ? "true" : undefined}>
              Geral
            </Link>
            {sports.map((sp) => (
              <Link
                key={sp.id}
                href={`/ranking?tab=overall&esporte=${sp.id}`}
                aria-current={sp.id === sport?.id ? "true" : undefined}
                style={{ "--sport": sp.color } as React.CSSProperties}
              >
                <SportIcon name={sp.icon} />
                {sp.name}
              </Link>
            ))}
          </DragScroll>
          {ovrRows.length === 0 ? (
            <div className="empty cut">
              <h3>Nenhum atleta cadastrado</h3>
            </div>
          ) : (
            <div>
              {ovrRows.map(({ u, ovr, rec, note }, i) => (
                <Link
                  href={sport ? `/atleta/${u.id}?esporte=${sport.id}` : `/atleta/${u.id}`}
                  key={u.id}
                  className={`rank-row${i === 0 ? " first" : ""}${i < 3 ? " top" : ""}`}
                >
                  <span className="pos">{i + 1}</span>
                  <Avatar user={u} size={40} color={sport?.color} />
                  <div>
                    <b>{u.name}</b>
                    <div className="small muted">
                      {rec.w}V {rec.l}D{rec.d ? ` ${rec.d}E` : ""}
                      {note ? `, ${note}` : ""}
                    </div>
                  </div>
                  <span className="big">{ovr}</span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
