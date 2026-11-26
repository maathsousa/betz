import type { AttrMap } from "@/lib/overall";
import { ATTRS } from "@/lib/overall";
import type { Sport } from "@/lib/types";
import { Avatar } from "./Avatar";
import { SportIcon } from "./Icons";

export function AthleteCard({
  user,
  sport,
  ovr,
  attrs,
  report,
}: {
  user: { id: string; name: string; photo_v?: number | null };
  sport: Sport;
  ovr: number;
  attrs: AttrMap;
  report: string;
}) {
  const shown = ATTRS.filter((a) => (sport.weights[a.key] ?? 0) > 0);
  return (
    <article className="athlete cut" style={{ "--sport": sport.color } as React.CSSProperties}>
      <div className="athlete-top">
        <div className="athlete-ovr">
          <b>{ovr}</b>
          <span className="sport-tag" style={{ color: "inherit" }}>
            <SportIcon name={sport.icon} />
            {sport.name}
          </span>
        </div>
        <Avatar user={user} size={108} color={sport.color} />
      </div>
      <div className="athlete-name">{user.name}</div>
      <div className="attrs">
        {shown.map((a) => (
          <div className="attr" key={a.key} title={a.long}>
            <b>{attrs[a.key]}</b>
            <span>{a.long}</span>
          </div>
        ))}
      </div>
      <p className="small" style={{ position: "relative", marginTop: 16, maxWidth: "60ch" }}>{report}</p>
    </article>
  );
}
