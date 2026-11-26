import { EventCreator } from "@/components/admin/EventCreator";
import { ovrOf, snapshot } from "@/lib/data";

export const metadata = { title: "Novo bolão | Betz" };

export default async function Page() {
  const s = await snapshot();
  const sports = s.sports.filter((x) => x.active);
  const athletes = s.users
    .filter((u) => !u.blocked)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((u) => ({
      id: u.id,
      name: u.name,
      photo_v: u.photo_v,
      ovr: Object.fromEntries(sports.map((sp) => [sp.id, ovrOf(s, u, sp)])),
      guest: s.guests.has(u.id),
    }));
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Novo bolão</h1>
          <p className="muted">O bolão nasce como rascunho. Você confere os pontos e só depois publica.</p>
        </div>
      </div>
      <EventCreator
        sports={sports.map(({ id, name, icon, color, format, scoring, params }) => ({ id, name, icon, color, format, scoring, params }))}
        athletes={athletes}
        margin={s.settings.margin}
        defaultMax={s.settings.max_stake}
      />
    </>
  );
}
