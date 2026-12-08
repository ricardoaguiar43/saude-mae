import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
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
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur md:static">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
          <Link href="/inicio" className="flex items-center gap-2 font-semibold">
            <HeartPulse className="size-5 text-primary" aria-hidden />
            Saúde da mãe
          </Link>
        </div>
      </header>
      <div className="hidden md:block">
        <BottomNav />
      </div>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-28 md:pb-10">{children}</main>
      <div className="md:hidden">
        <BottomNav />
      </div>
    </div>
  );
}
