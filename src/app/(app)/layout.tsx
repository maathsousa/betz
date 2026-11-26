import { Header } from "@/components/Header";
import { SlipLayout, SlipProvider } from "@/components/Slip";
import { requireUser } from "@/lib/auth";
import { snapshot } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const s = await snapshot();
  const me = s.users.find((u) => u.id === session.uid);
  const canBet = session.role === "user";
  return (
    <SlipProvider canBet={canBet}>
      <Header session={session} photoV={me?.photo_v} />
      <main className="wrap page">
        <SlipLayout min={s.settings.min_stake}>{children}</SlipLayout>
      </main>
    </SlipProvider>
  );
}
