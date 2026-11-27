import Link from "next/link";
import { AthleteCard } from "./AthleteCard";
import { SportIcon } from "./Icons";
import { athleteCard, athleteRecord, badges, betStats, generalOf, type Snap } from "@/lib/data";
import { signedMoney } from "@/lib/format";
import { DragScroll } from "./DragScroll";

export function AthleteView({
  s,
  userId,
  sportId,
  basePath,
  children,
}: {
  s: Snap;
  userId: string;
  sportId?: string;
  basePath: string;
  children?: React.ReactNode;
}) {
  const user = s.users.find((u) => u.id === userId)!;
  const sports = s.sports.filter((x) => x.active);
  const cards = sports.map((sp) => ({ sp, ...athleteCard(s, user, sp) }));
  const best = [...cards].sort((a, b) => b.ovr - a.ovr)[0];
  const current = cards.find((c) => c.sp.id === sportId) ?? best;
  const rec = athleteRecord(s, user.id, current?.sp.id);
  const all = athleteRecord(s, user.id);
  const st = betStats(s, user.id);
  const bs = badges(s, user);
  const g = generalOf(s, user);

  return (
    <>
      <DragScroll className="filters" aria-label="Esporte">
        {cards.map((c) => (
          <Link
            key={c.sp.id}
            href={`${basePath}?esporte=${c.sp.id}`}
            aria-current={c.sp.id === current?.sp.id ? "true" : undefined}
            style={{ "--sport": c.sp.color } as React.CSSProperties}
          >
            <SportIcon name={c.sp.icon} />
            {c.sp.name} <b className="num">{c.ovr}</b>
          </Link>
        ))}
      </DragScroll>
      <div className="grid-2" style={{ alignItems: "start" }}>
        {current && (
          <AthleteCard user={user} sport={current.sp} ovr={current.ovr} attrs={current.attrs} report={current.report} />
        )}
        <div className="stack">
          {user.bio && <p style={{ fontSize: 17 }}>“{user.bio}”</p>}
          <div className="panel cut general">
            <b className="general-ovr num">{g.ovr}</b>
            <div>
              <h3 style={{ margin: 0 }}>Overall geral</h3>
              <p className="small muted" style={{ margin: "4px 0 0" }}>
                Condicionamento {g.fitness}
                {g.top.length ? `, melhores esportes ${g.top.join(", ")}` : ", nenhum esporte preenchido ainda"}
                {g.bonus ? `, +${g.bonus} por jogar ${g.sports} esportes` : ""}.
              </p>
            </div>
          </div>
          <div className="panel cut">
            <h3>Em quadra{current ? `: ${current.sp.name}` : ""}</h3>
            <div className="row wrap-row" style={{ gap: 28 }}>
              <div className="stat">
                <span>Vitórias</span>
                <b>{rec.w}</b>
              </div>
              <div className="stat">
                <span>Derrotas</span>
                <b>{rec.l}</b>
              </div>
              {rec.d > 0 && (
                <div className="stat">
                  <span>Empates</span>
                  <b>{rec.d}</b>
                </div>
              )}
              <div className="stat">
                <span>Vitórias seguidas</span>
                <b>{all.streak}</b>
              </div>
            </div>
            {rec.history.length > 0 && (
              <div className="form-strip" style={{ marginTop: 14 }} aria-label="Últimos resultados">
                {rec.history.slice(-10).map((r, i) => (
                  <i key={i} className={r}>
                    {r}
                  </i>
                ))}
              </div>
            )}
          </div>
          <div className="panel cut">
            <h3>Nas apostas</h3>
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
            </div>
          </div>
          {bs.length > 0 && (
            <div className="row wrap-row" style={{ gap: 6 }}>
              {bs.map((b) => (
                <span className="badge cut" key={b.id}>
                  <b>{b.name}</b>
                  <span>{b.hint}</span>
                </span>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
    </>
  );
}
