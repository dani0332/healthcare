import { redirect } from "next/navigation";
import { IdleTimeout } from "@/components/auth/idle-timeout";
import { createClient } from "@/lib/supabase/server";

export default async function ProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <>
      <IdleTimeout />
      {children}
    </>
  );
}
