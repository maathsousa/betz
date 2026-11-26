import Link from "next/link";
import { SportIcon } from "@/components/Icons";
import { FORMAT_LABEL, SCORING_LABEL } from "@/lib/defaults";
import { snapshot } from "@/lib/data";

export const metadata = { title: "Categorias | Betz" };

export default async function Page() {
  const s = await snapshot();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Categorias</h1>
          <p className="muted">Cada esporte define o formato do jogo, os mercados e o peso de cada atributo no overall.</p>
        </div>
        <Link className="btn btn-lime" href="/admin/categorias/nova">Nova categoria</Link>
      </div>
      <div className="match-grid">
        {s.sports.map((sp) => (
          <Link key={sp.id} href={`/admin/categorias/${sp.id}`} className="panel cut" style={{ "--sport": sp.color, opacity: sp.active ? 1 : 0.55 } as React.CSSProperties}>
            <span className="sport-tag" style={{ fontSize: 18 }}>
              <SportIcon name={sp.icon} width={22} height={22} />
              {sp.name}
            </span>
            <p className="small muted" style={{ marginTop: 8 }}>
              {FORMAT_LABEL[sp.format]}
              {sp.format !== "multi" ? `, ${SCORING_LABEL[sp.scoring].toLowerCase()}` : ""}
              {sp.active ? "" : ". Inativa"}
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
