import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { GravadorProvider } from "@/components/GravadorProvider";
import { Indisponivel } from "@/components/Indisponivel";
import { obterMembro } from "@/lib/auth/sessao";
import { SupabaseIndisponivel } from "@/lib/supabase/erros";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  try {
    await obterMembro();
  } catch (e) {
    if (e instanceof SupabaseIndisponivel) return <Indisponivel />;
    throw e;
  }

  return (
    <GravadorProvider>
      <div className="flex min-h-dvh flex-col bg-muted/30">
        {/* Fixo no topo; no desktop leva a barra de navegação junto (no celular ela fica fixa embaixo). */}
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
            <Link href="/inicio" className="flex items-center gap-2 font-semibold">
              <HeartPulse className="size-5 text-primary" aria-hidden />
              Acompanhamento médico
            </Link>
          </div>
          <div className="hidden md:block">
            <BottomNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-28 md:pb-10">{children}</main>
        <div className="md:hidden">
          <BottomNav />
        </div>
      </div>
    </GravadorProvider>
  );
}
