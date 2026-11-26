"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  if (d > 0) return `${d}d ${p(h)}h`;
  return `${p(h)}:${p(m)}:${p(sec)}`;
}

export function Countdown({ to, label = "Fecha em" }: { to: string; label?: string }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <span className="clock">{label} <span className="num">--:--:--</span></span>;
  const left = target - now;
  if (left <= 0) return <span className="clock">Apostas encerradas</span>;
  return (
    <span className={`clock${left < 3600_000 ? " hot" : ""}`}>
      {label} <span className="num">{parts(left)}</span>
    </span>
  );
}
