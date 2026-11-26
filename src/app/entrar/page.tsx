import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Entrar | Betz" };

export default async function Page() {
  const s = await getSession();
  if (s) redirect(s.role === "admin" ? "/admin" : "/");
  return (
    <AuthShell title="Entrar">
      <LoginForm />
    </AuthShell>
  );
}
