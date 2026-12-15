import type { Metadata } from "next";
import { HeartPulse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MENSAGEM_RESTRITO, loginPorSenhaHabilitado } from "@/lib/auth/acesso";
import { entrarComGoogle } from "./actions";
import { FormLoginSenha } from "./form-senha";

export const metadata: Metadata = { title: "Entrar — Acompanhamento médico" };

const MENSAGENS: Record<string, string> = {
  restrito: MENSAGEM_RESTRITO,
  falha: "Não foi possível entrar. Tente de novo.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const erro = typeof params.erro === "string" ? MENSAGENS[params.erro] : undefined;
  const proximo = typeof params.proximo === "string" ? params.proximo : undefined;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 px-5 py-10">
      <div className="w-full max-w-sm space-y-8 rounded-2xl border bg-background p-7 shadow-sm">
        <div className="space-y-3 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <HeartPulse className="size-6" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Acompanhamento médico</h1>
          <p className="text-sm text-muted-foreground">Registro da família: consultas, exames e remédios num só lugar.</p>
        </div>

        {erro && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {erro}
          </p>
        )}

        <form action={entrarComGoogle}>
          <input type="hidden" name="proximo" value={proximo ?? ""} />
          <Button type="submit" className="h-12 w-full text-base">
            Entrar com Google
          </Button>
        </form>

        {loginPorSenhaHabilitado() && (
          <div className="space-y-3 border-t pt-6">
            <p className="text-xs text-muted-foreground">Somente no ambiente local de testes.</p>
            <FormLoginSenha proximo={proximo} />
          </div>
        )}
      </div>
    </main>
  );
}
