import { SettingsForm } from "@/components/admin/AdminForms";
import { snapshot } from "@/lib/data";

export const metadata = { title: "Configurações | Betz" };

export default async function Page() {
  const s = await snapshot();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Configurações</h1>
          <p className="muted">Valor fixo da entrada. O pote de cada bolão é a soma das entradas.</p>
        </div>
      </div>
      <section className="panel cut" style={{ maxWidth: 640 }}>
        <SettingsForm values={s.settings} />
      </section>
    </>
  );
}
