import { notFound } from "next/navigation";
import { OverrideForm, ResetPasswordButton } from "@/components/admin/AdminForms";
import { ConfirmButton } from "@/components/admin/EventForms";
import { AthleteView } from "@/components/AthleteView";
import { SportIcon } from "@/components/Icons";
import { deleteUser, resetDelta, toggleBlock } from "../../actions";
import { athleteCard, snapshot } from "@/lib/data";
import { baseOverall } from "@/lib/overall";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ esporte?: string }> }) {
  const { id } = await params;
  const { esporte } = await searchParams;
  const s = await snapshot();
  const u = s.users.find((x) => x.id === id);
  if (!u) notFound();
  const sports = s.sports.filter((x) => x.active);
  const year = new Date().getFullYear();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{u.name}</h1>
          <p className="muted">
            {u.height_cm ? `${u.height_cm} cm` : "Altura não informada"}, {u.weight_kg ? `${u.weight_kg} kg` : "peso não informado"},{" "}
            {u.birth_year ? `${year - u.birth_year} anos` : "idade não informada"}, treina {u.training_per_week ?? "?"}x por semana.
          </p>
        </div>
        <div className="row wrap-row" style={{ alignItems: "start" }}>
          <ResetPasswordButton userId={u.id} name={u.name} />
          <ConfirmButton action={toggleBlock.bind(null, u.id, !u.blocked)} label={u.blocked ? "Desbloquear" : "Bloquear"} />
          <ConfirmButton action={deleteUser.bind(null, u.id)} label="Excluir conta" className="btn btn-danger btn-sm" confirm={`Excluir ${u.name} e todas as apostas dessa pessoa?`} />
        </div>
      </div>

      <section className="panel cut" style={{ marginBottom: 24 }}>
        <h2>Conferir overall</h2>
        <p className="small muted" style={{ marginTop: -6, marginBottom: 14 }}>
          O automático é questionário + ajuste pelos resultados. Preencha um número para fixar o overall; deixe vazio para voltar ao automático.
        </p>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr><th>Esporte</th><th className="r">Questionário</th><th className="r">Resultados</th><th className="r">Atual</th><th>Fixar</th><th /></tr>
            </thead>
            <tbody>
              {sports.map((sp) => {
                const c = athleteCard(s, u, sp);
                const base = baseOverall(c.attrs, sp);
                const delta = c.us?.ovr_delta ?? 0;
                return (
                  <tr key={sp.id}>
                    <td><span className="sport-tag" style={{ "--sport": sp.color } as React.CSSProperties}><SportIcon name={sp.icon} />{sp.name}</span></td>
                    <td className="r num">{base}</td>
                    <td className={`r num ${delta > 0 ? "win" : delta < 0 ? "loss" : ""}`}>{delta > 0 ? `+${delta}` : delta}</td>
                    <td className="r num" style={{ fontWeight: 900, fontSize: 20 }}>{c.ovr}</td>
                    <td><OverrideForm userId={u.id} sportId={sp.id} current={c.us?.ovr_override ?? null} auto={Math.max(1, Math.min(99, base + delta))} /></td>
                    <td>{delta !== 0 && <ConfirmButton action={resetDelta.bind(null, u.id, sp.id)} label="Zerar ajuste" confirm="Zerar o ajuste pelos resultados?" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <AthleteView s={s} userId={u.id} sportId={esporte} basePath={`/admin/atletas/${u.id}`} />
    </>
  );
}
