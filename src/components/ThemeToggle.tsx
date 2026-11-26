"use client";

import { Icon } from "./Icons";

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try {
      localStorage.setItem("betz-theme", next);
    } catch {}
  };
  return (
    <button type="button" className="iconbtn" onClick={toggle} aria-label="Alternar tema claro/escuro">
      <Icon name="sun" className="theme-sun" />
      <Icon name="moon" className="theme-moon" />
    </button>
  );
}

/** Roda antes da pintura para não piscar o tema errado. */
export const themeScript = `try{var t=localStorage.getItem("betz-theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){document.documentElement.dataset.theme="dark"}`;
