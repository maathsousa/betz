import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton, CustomMarketForm, EventInfoForm, OddsEditor, SettleForm } from "@/components/admin/EventForms";
import { Fighters, StatusTag, scoreText } from "@/components/Matchup";
import { SportIcon } from "@/components/Icons";
import { cancel, deleteCustomMarket, deleteEvent, publishEvent, regenerateOdds, unpublishEvent } from "../../actions";
import { eventView, snapshot } from "@/lib/data";
import { fmtOdd, isoToBrInput, money } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await snapshot();
  const e = s.events.find((x) => x.id === id);
  if (!e) notFound();
  const v = eventView(s, e);
  const sport = v.sport;
  const hasBets = v.bets.length > 0;
  const finished = e.status === "settled" || e.status === "cancelled";
  const mode = sport.format === "multi" || v.sides.length > 2 ? "order" : sport.scoring === "none" ? "winner" : "score";
  const bestOf = sport.scoring === "sets" ? (e.params.best_of ?? sport.params.best_of ?? 3) : undefined;

  const pub = publishEvent.bind(null, e.id);
  const unpub = unpublishEvent.bind(null, e.id);
  const regen = regenerateOdds.bind(null, e.id);
  const del = deleteEvent.bind(null, e.id);
  const can = cancel.bind(null, e.id);
  const custom = v.markets.filter((m) => m.kind === "custom");
  const betOn = new Set(v.bets.flatMap((b) => b.legs.map((l) => l.selection_id)));

  return (
    <>
      <div className="page-head">
        <div>
          <span className="sport-tag" style={{ "--sport": sport.color } as React.CSSProperties}>
            <SportIcon name={sport.icon} />
            {sport.name}
          </span>
          <h1 style={{ marginTop: 8 }}>{e.title}</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            <StatusTag v={v} /> {scoreText(v) ? `Resultado: ${scoreText(v)}` : ""}
          </p>
        </div>
        <div className="row wrap-row">
          <Link className="btn btn-ghost btn-sm" href={`/evento/${e.id}`}>Ver como apostador</Link>
          {e.status === "draft" && <ConfirmButton action={pub} label="Publicar jogo" className="btn btn-lime btn-sm" />}
          {e.status === "open" && !hasBets && <ConfirmButton action={unpub} label="Voltar para rascunho" />}
        </div>
      </div>

      <section className="matchup cut" style={{ "--sport": sport.color, marginBottom: 20 } as React.CSSProperties}>
        <Fighters v={v} />
      </section>

      {!finished && e.status === "open" && (
        <section className="panel cut" style={{ marginBottom: 20 }}>
          <h2>Lançar resultado</h2>
          <SettleForm
            eventId={e.id}
            mode={mode}
            sides={v.sides.map((x) => ({ id: x.id, label: x.label }))}
            allowDraw={sport.format === "duel_draw"}
            bestOf={bestOf}
            customMarkets={custom.map((m) => ({ id: m.id, label: m.label, selections: m.selections.map(({ id, label }) => ({ id, label })) }))}
          />
          <p className="small muted" style={{ marginTop: 12 }}>
            Pote de {money(v.pool)}. Ele é dividido entre os bilhetes que acertarem tudo, na proporção valor x odd. Se ninguém acertar, todo mundo recebe de volta.
          </p>
        </section>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="panel cut">
          <div className="row between" style={{ marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>Odds</h2>
            {!hasBets && !finished && (
              <ConfirmButton action={regen} label="Recalcular pelo overall" confirm="Recalcular todas as odds a partir do overall atual? Suas edições manuais serão perdidas." />
            )}
          </div>
          <p className="small muted" style={{ marginBottom: 14 }}>
            {finished
              ? "Jogo encerrado."
              : "Edite à vontade. Depois de publicado, a odd ainda se mexe até 15% conforme o volume apostado."}
          </p>
          <OddsEditor
            eventId={e.id}
            locked={finished}
            markets={v.markets.map((m) => ({ id: m.id, label: m.label, selections: m.selections.map(({ id, label, base_odd, odd }) => ({ id, label, base_odd, odd })) }))}
          />
        </section>

        <div className="stack">
          {!finished && (
            <section className="panel cut">
              <h2>Mercados extras</h2>
              <p className="small muted" style={{ marginTop: -6, marginBottom: 14 }}>
                Crie perguntas próprias para apostar, como melhor pace, quem faz mais pontos ou quem chega por último.
              </p>
              {custom.length > 0 && (
                <div className="stack" style={{ gap: 8, marginBottom: 16 }}>
                  {custom.map((m) => (
                    <div className="row between" key={m.id} style={{ background: "var(--bg)", padding: "10px 12px" }}>
                      <span>
                        <b>{m.label}</b>
                        <span className="small muted"> {m.selections.length} opções</span>
                      </span>
                      {!m.selections.some((x) => betOn.has(x.id)) && (
                        <ConfirmButton action={deleteCustomMarket.bind(null, m.id)} label="Excluir" confirm={`Excluir o mercado "${m.label}"?`} />
                      )}
                    </div>
                  ))}
                </div>
              )}
              <CustomMarketForm eventId={e.id} competitors={v.sides.length} />
            </section>
          )}

          {!finished && (
            <section className="panel cut">
              <h2>Dados do jogo</h2>
              <EventInfoForm
                eventId={e.id}
                values={{
                  title: e.title,
                  location: e.location ?? "",
                  starts_at: isoToBrInput(e.starts_at),
                  closes_at: isoToBrInput(e.closes_at),
                  max_stake: e.max_stake ? String(e.max_stake) : "",
                }}
              />
            </section>
          )}

          <section className="panel cut">
            <div className="row between" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0 }}>Apostas</h2>
              <span className="num" style={{ fontSize: 22, fontWeight: 900 }}>{money(v.pool)}</span>
            </div>
            {v.bets.length === 0 ? (
              <p className="muted small">Ninguém apostou ainda.</p>
            ) : (
              <div className="table-scroll">
                <table className="table">
                  <thead><tr><th>Quem</th><th>Em</th><th className="r">Odd</th><th className="r">Valor</th></tr></thead>
                  <tbody>
                    {v.bets.map(({ legs, ticket, user, prize }) => (
                      <tr key={ticket.id}>
                        <td>{user?.name ?? "Removido"}</td>
                        <td>
                          {legs.map((l) => (
                            <div key={l.id}>
                              {l.label} <span className="small muted">{l.market_label}</span>
                            </div>
                          ))}
                        </td>
                        <td className="r num">{fmtOdd(ticket.odd)}</td>
                        <td className="r num" style={{ fontWeight: 800 }}>
                          {money(ticket.stake)}
                          {ticket.status === "pending" && <div className="small muted">até {money(prize)}</div>}
                          {ticket.status === "won" && <div className="small win">levou {money(ticket.payout)}</div>}
                          {ticket.status === "void" && <div className="small muted">devolvido</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {!finished && (
            <section className="panel cut">
              <h2>Zona de perigo</h2>
              <div className="row wrap-row">
                {hasBets ? (
                  <ConfirmButton action={can} label="Cancelar jogo e devolver apostas" className="btn btn-danger btn-sm" confirm="Cancelar o jogo? Todas as apostas serão anuladas." />
                ) : (
                  <ConfirmButton action={del} label="Excluir jogo" className="btn btn-danger btn-sm" confirm="Excluir este jogo?" />
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
