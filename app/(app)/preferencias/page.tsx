import { Cabecalho } from "@/components/Cabecalho";
import { Button } from "@/components/ui/button";
import { obterMembro } from "@/lib/auth/sessao";
import { definirLembretes } from "./actions";

export default async function PreferenciasPage() {
  const membro = await obterMembro();
  return (
    <>
      <Cabecalho titulo="Preferências" voltar="/mais" />
      <form action={definirLembretes} className="space-y-4 rounded-xl border bg-background p-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="recebe_lembretes"
            defaultChecked={membro.recebe_lembretes}
            className="mt-1 size-5 accent-[var(--primary)]"
          />
          <span>
            <span className="block font-medium">Receber lembretes por e-mail</span>
            <span className="block text-sm text-muted-foreground">
              Um e-mail para {membro.email} no dia anterior a consultas, exames agendados e prazos de pendências.
            </span>
          </span>
        </label>
        <Button type="submit" className="h-11">Salvar</Button>
      </form>
    </>
  );
}
