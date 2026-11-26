import Link from "next/link";
import { logout } from "@/app/actions";
import type { Session } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Icon } from "./Icons";
import { Wordmark } from "./Logo";
import { TabBar, TopNav } from "./Nav";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ session, photoV }: { session: Session; photoV?: number | null }) {
  const admin = session.role === "admin";
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href={admin ? "/admin" : "/"} aria-label="Betz, início">
            <Wordmark />
          </Link>
          <TopNav admin={admin} />
          <span className="spacer" />
          {admin && (
            <Link href="/admin" className="admin-badge">Admin</Link>
          )}
          <ThemeToggle />
          {!admin && (
            <Link href="/perfil" aria-label="Meu perfil">
              <Avatar user={{ id: session.uid, name: session.name, photo_v: photoV }} size={38} />
            </Link>
          )}
          <form action={logout}>
            <button className="iconbtn" aria-label="Sair">
              <Icon name="sair" />
            </button>
          </form>
        </div>
      </header>
      <TabBar admin={admin} />
    </>
  );
}
