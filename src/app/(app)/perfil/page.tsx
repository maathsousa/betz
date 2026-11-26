import Link from "next/link";
import { redirect } from "next/navigation";
import { AthleteView } from "@/components/AthleteView";
import { PasswordForm, PhotoForm, ProfileForm } from "@/components/ProfileForms";
import { getSession } from "@/lib/auth";
import { snapshot } from "@/lib/data";

export const metadata = { title: "Meu perfil | Betz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ novo?: string; esporte?: string }> }) {
  const { novo, esporte } = await searchParams;
  const session = (await getSession())!;
  if (session.role === "admin") redirect("/admin");
  const s = await snapshot();
  const me = s.users.find((u) => u.id === session.uid)!;
  const sports = s.sports.filter((x) => x.active);
  const mine = s.userSports.filter((x) => x.user_id === me.id);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Meu perfil</h1>
          <p className="muted">
            Seu card é montado com o que você preencher aqui. Depois, cada jogo finalizado ajusta o overall.{" "}
            <Link className="link" href={`/atleta/${me.id}`}>Ver como os outros veem</Link>
          </p>
        </div>
      </div>
      {novo && (
        <p className="alert alert-ok" style={{ marginBottom: 20 }}>
          Conta criada. Preencha o questionário abaixo para gerar seu overall.
        </p>
      )}
      <AthleteView s={s} userId={me.id} sportId={esporte} basePath="/perfil">
        <div className="panel cut">
          <h3>Foto</h3>
          <PhotoForm hasPhoto={!!me.photo_v} />
        </div>
      </AthleteView>
      <div style={{ marginTop: 28 }}>
        <ProfileForm
          me={me}
          sports={sports.map(({ id, name, icon, color }) => ({ id, name, icon, color }))}
          mine={mine.map(({ sport_id, years, level, per_month, competed }) => ({ sport_id, years, level, per_month, competed }))}
        />
      </div>
      <section className="panel cut" style={{ marginTop: 28, maxWidth: 420 }}>
        <h2>Senha</h2>
        <PasswordForm />
      </section>
    </>
  );
}
