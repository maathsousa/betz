import { Header } from "@/components/Header";
import { requireUser } from "@/lib/auth";
import { snapshot } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const s = await snapshot();
  const me = s.users.find((u) => u.id === session.uid);
  return (
    <>
      <Header session={session} photoV={me?.photo_v} />
      <main className="wrap page">{children}</main>
    </>
  );
}
