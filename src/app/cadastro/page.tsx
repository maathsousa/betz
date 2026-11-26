import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { RegisterForm } from "@/components/AuthForms";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Criar conta | Betz" };

export default async function Page() {
  if (await getSession()) redirect("/");
  return (
    <AuthShell title="Criar conta">
      <RegisterForm />
    </AuthShell>
  );
}
