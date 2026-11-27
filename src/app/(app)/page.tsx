import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { SportIcon } from "@/components/Icons";
import { BolaoCard } from "@/components/Bolao";
import { getSession } from "@/lib/auth";
import { eventView, snapshot } from "@/lib/data";
import { DragScroll } from "@/components/DragScroll";


export const metadata = { title: "Bolões | Betz" };

export default async function Home({ searchParams }: { searchParams: Promise<{ esporte?: string }> }) {
  const { esporte } = await searchParams;
  const session = (await getSession())!;
  const s = await snapshot();
  const visible = s.events.filter((e) => e.status !== "draft" && (!esporte || e.sport_id === esporte));
  const views = visible.map((e) => eventView(s, e));
  const open = views.filter((v) => v.isOpen).sort((a, b) => a.event.closes_at.localeCompare(b.event.closes_at));
  const waiting = views
    .filter((v) => v.event.status === "open" && !v.isOpen)
    .sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at));
  const done = views
    .filter((v) => v.event.status === "settled" || v.event.status === "cancelled")
    .sort((a, b) => (b.event.settled_at ?? "").localeCompare(a.event.settled_at ?? ""))
    .slice(0, 6);
  const usedSports = new Set(s.events.filter((e) => e.status !== "draft").map((e) => e.sport_id));
  const sports = s.sports.filter((sp) => usedSports.has(sp.id));

  const feed = [...s.tickets]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8)
    .map((t) => ({ t, user: s.users.find((u) => u.id === t.user_id), legs: s.legs.filter((l) => l.ticket_id === t.id) }))
    .filter((x) => x.legs.length);
  const mineIds = new Set(s.tickets.filter((t) => t.user_id === session.uid).flatMap((t) => s.legs.filter((l) => l.ticket_id === t.id).map((l) => l.event_id)));

  const first = session.name.split(" ")[0];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{session.role === "admin" ? "Bolões" : `Bora, ${first}`}</h1>
          <p className="muted">
            {open.length
              ? `${open.length} ${open.length === 1 ? "bolão aberto" : "bolões abertos"}. Monte sua cartela: entrada fixa, quem fizer mais pontos leva o pote.`
              : "Nenhum bolão aberto agora. Assim que o admin publicar, ele aparece aqui."}
          </p>
        </div>
      </div>

      {sports.length > 1 && (
        <DragScroll className="filters" aria-label="Filtrar por esporte">
          <Link href="/" aria-current={!esporte ? "true" : undefined}>Todos</Link>
          {sports.map((sp) => (
            <Link
              key={sp.id}
              href={`/?esporte=${sp.id}`}
              aria-current={esporte === sp.id ? "true" : undefined}
              style={{ "--sport": sp.color } as React.CSSProperties}
            >
              <SportIcon name={sp.icon} />
              {sp.name}
            </Link>
          ))}
        </DragScroll>
      )}

      {open.length > 0 ? (
        <div className="bolao-grid">
          {open.map((v) => <BolaoCard key={v.event.id} v={v} mine={mineIds.has(v.event.id)} />)}
        </div>
      ) : (
        <div className="empty cut">
          <h3>Nenhum bolão rolando</h3>
          <p>Enquanto isso, complete seu perfil para o seu overall ficar certo.</p>
          {session.role === "user" && <Link className="btn" href="/perfil" style={{ marginTop: 16 }}>Completar perfil</Link>}
        </div>
      )}

      {waiting.length > 0 && (
        <>
          <div className="section-title"><h2>Fechados, esperando resultado</h2></div>
          <div className="bolao-grid">
            {waiting.map((v) => <BolaoCard key={v.event.id} v={v} mine={mineIds.has(v.event.id)} />)}
          </div>
        </>
      )}

      {done.length > 0 && (
        <>
          <div className="section-title"><h2>Resultados</h2></div>
          <div className="bolao-grid">
            {done.map((v) => <BolaoCard key={v.event.id} v={v} mine={mineIds.has(v.event.id)} />)}
          </div>
        </>
      )}

      {feed.length > 0 && (
        <>
          <div className="section-title"><h2>Últimas cartelas</h2></div>
          <div className="feed">
            {feed.map(({ t, user, legs }) => (
              <div className="feed-item" key={t.id}>
                {user ? <Avatar user={user} size={32} /> : <span />}
                <div>
                  <b>{user?.name ?? "Alguém"}</b>{" "}
                  <span className="muted">entrou no bolão com {legs.length} {legs.length === 1 ? "palpite" : "palpites"}</span>
                  <div className="small muted">{legs[0]?.event_title}</div>
                </div>
                <span className="num" style={{ fontWeight: 800, fontSize: 18 }}>{Math.round(t.odd)} <span className="small muted">pts</span></span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
