"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icons";

const items = [
  { href: "/", label: "Bolões", icon: "jogos" },
  { href: "/apostas", label: "Meus bilhetes", short: "Bilhetes", icon: "apostas" },
  { href: "/ranking", label: "Ranking", icon: "ranking" },
  { href: "/perfil", label: "Meu perfil", short: "Perfil", icon: "perfil" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" || path.startsWith("/evento") : path.startsWith(href));

export function TopNav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const list = admin ? items.filter((i) => i.href !== "/apostas" && i.href !== "/perfil") : items;
  return (
    <nav className="topnav" aria-label="Principal">
      {list.map((i) => (
        <Link key={i.href} href={i.href} aria-current={isActive(path, i.href) ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function TabBar({ admin }: { admin: boolean }) {
  const path = usePathname();
  const list = admin
    ? [items[0], items[2], { href: "/admin", label: "Painel", short: "Painel", icon: "admin" }]
    : items;
  return (
    <nav className="tabbar" aria-label="Principal" style={admin ? { gridTemplateColumns: "repeat(3, 1fr)" } : undefined}>
      {list.map((i) => (
        <Link key={i.href} href={i.href} aria-current={isActive(path, i.href) ? "page" : undefined}>
          <Icon name={i.icon} />
          {"short" in i && i.short ? i.short : i.label}
        </Link>
      ))}
    </nav>
  );
}
