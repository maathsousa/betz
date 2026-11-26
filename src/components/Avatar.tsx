import { initials } from "@/lib/format";

export function Avatar({
  user,
  size = 44,
  color,
}: {
  user: { id: string; name: string; photo_v?: number | null };
  size?: number;
  color?: string;
}) {
  const style = { "--size": `${size}px`, "--av": color ?? "var(--brand)" } as React.CSSProperties;
  return (
    <span className="avatar" style={style} title={user.name}>
      {user.photo_v ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/foto/${user.id}?v=${user.photo_v}`} alt="" loading="lazy" />
      ) : (
        initials(user.name)
      )}
    </span>
  );
}
