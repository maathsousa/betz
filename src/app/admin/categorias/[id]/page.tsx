import { notFound } from "next/navigation";
import { SportForm } from "@/components/admin/AdminForms";
import { snapshot } from "@/lib/data";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await snapshot();
  const sport = id === "nova" ? undefined : s.sports.find((x) => x.id === id);
  if (id !== "nova" && !sport) notFound();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{sport ? sport.name : "Nova categoria"}</h1>
          <p className="muted">Mudanças no formato valem para jogos novos. Jogos já criados mantêm os mercados que têm.</p>
        </div>
      </div>
      <section className="panel cut" style={{ maxWidth: 760 }}>
        <SportForm sport={sport} />
      </section>
    </>
  );
}
