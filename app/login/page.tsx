import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { LoginForm } from "@/components/auth/login-form";

async function LoginContent() {
  const session = await getServerSession();
  if (session?.user) {
    redirect("/");
  }
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-xl py-16 text-center font-bold text-slate-600">
          Memuat Halaman Login SI-BMD ALE...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

