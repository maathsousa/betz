import { AdminNav } from "@/components/admin/AdminNav";
import { Header } from "@/components/Header";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <>
      <Header session={session} />
      <main className="wrap page">
        <AdminNav />
        {children}
      </main>
    </>
  );
}
