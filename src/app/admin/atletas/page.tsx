import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { betStats, generalOf, ovrOf, snapshot } from "@/lib/data";
import { signedMoney } from "@/lib/format";
import { GuestForm } from "@/components/admin/AdminForms";

export const metadata = { title: "Atletas | Betz" };

export default async function Page() {
  const s = await snapshot();
  const sports = s.sports.filter((x) => x.active);
  const users = [...s.users].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Atletas</h1>
          <p className="muted">{users.length} {users.length === 1 ? "pessoa cadastrada" : "pessoas cadastradas"}. Toque num nome para conferir o overall, bloquear ou resetar a senha.</p>
        </div>
      </div>
      <section className="panel cut" style={{ marginBottom: 20, maxWidth: 620 }}>
        <h2>Pré-cadastrar</h2>
        <p className="small muted" style={{ marginTop: -6, marginBottom: 12 }}>
          Para montar jogos antes de a pessoa entrar. Quando ela criar a conta com o mesmo nome, assume o perfil, os jogos e o overall.
        </p>
        <GuestForm />
      </section>
      {users.length === 0 ? (
        <div className="empty cut"><h3>Ninguém cadastrado</h3><p>Passe o link do Betz para a galera criar conta, ou pré-cadastre acima.</p></div>
      ) : (
        <div className="panel cut table-scroll" style={{ padding: 8 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Nome</th>
                <th className="r">Geral</th>
                {sports.map((sp) => <th key={sp.id} className="r" style={{ color: sp.color }}>{sp.name}</th>)}
                <th className="r">Lucro</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={u.blocked ? { opacity: 0.5 } : undefined}>
                  <td>
                    <Link href={`/admin/atletas/${u.id}`} className="row" style={{ gap: 10 }}>
                      <Avatar user={u} size={32} />
                      <span className="link">{u.name}</span>
                      {u.blocked && <span className="pill lost">Bloqueado</span>}
                      {s.guests.has(u.id) && <span className="pill">Sem conta</span>}
                    </Link>
                  </td>
                  <td className="r num" style={{ fontWeight: 900, fontSize: 18 }}>{generalOf(s, u).ovr}</td>
                  {sports.map((sp) => <td key={sp.id} className="r num" style={{ fontWeight: 800, fontSize: 18 }}>{ovrOf(s, u, sp)}</td>)}
                  <td className="r num">{signedMoney(betStats(s, u.id).profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
