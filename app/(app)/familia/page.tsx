import { Cabecalho } from "@/components/Cabecalho";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { atualizarMembro } from "./actions";
import { FormConvite } from "./form-convite";

export default async function FamiliaPage() {
  const eu = await exigirAdmin();
  const supabase = await criarClienteServidor();
  const { data: membros, error } = await supabase
    .from("membros")
    .select("id, email, nome, papel, ativo, recebe_lembretes, user_id")
    .order("criado_em");
  if (error) throw error;

  return (
    <>
      <Cabecalho titulo="Família" voltar="/mais" subtitulo="Quem pode entrar no app." />
      <div className="space-y-6">
        <ul className="space-y-3">
          {membros.map((m) => {
            const souEu = m.id === eu.id;
            return (
              <li key={m.id} className="rounded-xl border bg-background p-4" data-testid={`membro-${m.email}`}>
                <form action={atualizarMembro} className="space-y-3">
                  <input type="hidden" name="id" value={m.id} />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{m.nome ?? m.email}</span>
                    {!m.ativo && <Badge variant="secondary">desativado</Badge>}
                    {!m.user_id && m.ativo && <Badge variant="outline">ainda não entrou</Badge>}
                    {souEu && <Badge>você</Badge>}
                  </div>
                  <p className="text-sm break-all text-muted-foreground">{m.email}</p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
                    <label className="flex items-center gap-2">
                      Papel
                      <select name="papel" defaultValue={m.papel} disabled={souEu} className="h-10 rounded-lg border bg-background px-2">
                        <option value="editor">editor</option>
                        <option value="admin">admin</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="ativo" defaultChecked={m.ativo} disabled={souEu} className="size-5" />
                      Ativo
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="recebe_lembretes" defaultChecked={m.recebe_lembretes} className="size-5" />
                      Recebe lembretes
                    </label>
                  </div>
                  <Button type="submit" variant="outline" className="h-10">Salvar</Button>
                </form>
              </li>
            );
          })}
        </ul>
        <FormConvite />
      </div>
    </>
  );
}
