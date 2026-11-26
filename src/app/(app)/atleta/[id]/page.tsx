import { notFound } from "next/navigation";
import { AthleteView } from "@/components/AthleteView";
import { snapshot } from "@/lib/data";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ esporte?: string }>;
}) {
  const { id } = await params;
  const { esporte } = await searchParams;
  const s = await snapshot();
  const user = s.users.find((u) => u.id === id);
  if (!user) notFound();
  return (
    <>
      <div className="page-head">
        <h1>{user.name}</h1>
      </div>
      <AthleteView s={s} userId={user.id} sportId={esporte} basePath={`/atleta/${user.id}`} />
    </>
  );
}
