import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton, CustomMarketForm, EventInfoForm, OddsEditor, SettleForm } from "@/components/admin/EventForms";
import { Fighters, StatusTag, scoreText } from "@/components/Matchup";
import { SportIcon } from "@/components/Icons";
import { cancel, deleteCustomMarket, deleteEvent, publishEvent, regenerateOdds, unpublishEvent } from "../../actions";
import { eventView, snapshot } from "@/lib/data";
import { isoToBrInput, money } from "@/lib/format";
import { PotBoard } from "@/components/Bolao";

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

      <section className="matchup cut" style={{ "--sport": sport.color } as React.CSSProperties}>
        <Fighters v={v} />
      </section>
      <div style={{ marginBottom: 20 }}>
        <PotBoard v={v} />
      </div>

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
            Pote de {money(v.pool)}: 80% para o 1º, 15% para o 2º e 5% para o último. Empate divide; se ninguém fizer ponto, a entrada volta para todos.
          </p>
        </section>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="panel cut">
          <div className="row between" style={{ marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>Pontos de cada palpite</h2>
            {!hasBets && !finished && (
              <ConfirmButton action={regen} label="Recalcular pelo overall" confirm="Recalcular os pontos a partir do overall atual? Suas edições manuais serão perdidas." />
            )}
          </div>
          <p className="small muted" style={{ marginBottom: 14 }}>
            {finished
              ? "Jogo encerrado."
              : "Sugeridos pelo overall: favorito vale pouco, zebra vale muito. Mudar os pontos vale para todas as cartelas, inclusive as já feitas."}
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
              <h2>Perguntas extras</h2>
              <p className="small muted" style={{ marginTop: -6, marginBottom: 14 }}>
                Crie perguntas próprias para a cartela, como melhor pace, quem faz mais pontos ou quem chega por último.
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
                }}
              />
            </section>
          )}

          <section className="panel cut">
            <div className="row between" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0 }}>Cartelas</h2>
              <span className="num" style={{ fontSize: 22, fontWeight: 900 }}>{money(v.pool)}</span>
            </div>
            {v.board.length === 0 ? (
              <p className="muted small">Ninguém entrou ainda.</p>
            ) : (
              <div className="table-scroll">
                <table className="table">
                  <thead><tr><th>Quem</th><th>Palpites</th><th className="r">Pontos</th><th className="r">Prêmio</th></tr></thead>
                  <tbody>
                    {v.board.map((r) => (
                      <tr key={r.ticket.id}>
                        <td>
                          {r.pos ? `${r.pos}º ` : ""}{r.user?.name ?? "Removido"}
                        </td>
                        <td>
                          {r.legs.map((l) => (
                            <div key={l.id} className={l.outcome === "won" ? "win" : l.outcome === "lost" ? "muted" : undefined}>
                              {l.label} <span className="small muted">{l.market_label}</span>
                            </div>
                          ))}
                        </td>
                        <td className="r num" style={{ fontWeight: 800 }}>
                          {r.score ?? r.max}
                          <div className="small muted">{r.score == null ? "possíveis" : `de ${r.max}`}</div>
                        </td>
                        <td className="r num" style={{ fontWeight: 800 }}>
                          {r.ticket.status === "pending" ? money(r.ticket.stake) : money(r.ticket.payout)}
                          <div className="small muted">
                            {r.ticket.status === "pending" ? "entrada" : r.ticket.status === "void" ? "devolvido" : r.place === "last" ? "lanterna" : ""}
                          </div>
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
                  <ConfirmButton action={can} label="Cancelar bolão e devolver entradas" className="btn btn-danger btn-sm" confirm="Cancelar o bolão? A entrada de todo mundo volta." />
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
