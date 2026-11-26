"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Jogos" },
  { href: "/admin/eventos/novo", label: "Novo jogo" },
  { href: "/admin/apostas", label: "Apostas" },
  { href: "/admin/atletas", label: "Atletas" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/config", label: "Configurações" },
];

export function AdminNav() {
  const path = usePathname();
  const active = (href: string) =>
    href === "/admin" ? path === "/admin" || (path.startsWith("/admin/eventos/") && !path.endsWith("/novo")) : path.startsWith(href);
  return (
    <nav className="admin-nav" aria-label="Painel do admin">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(i.href) ? "true" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
