"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type PrescricaoEmUso = { id: string; medicamento: string; dose: string | null; posologia: string | null };

type Item =
  | { chave: number; acao: "nova"; medicamento: string; dose: string; posologia: string }
  | { chave: number; acao: "alterar"; prescricao_id: string; nova_dose: string; posologia: string };

let seq = 0;

/** Seção "Adicionar ou alterar prescrição" do formulário da consulta. Serializa em prescricoes_json. */
export function PrescricoesDaConsulta({ emUso, erro }: { emUso: PrescricaoEmUso[]; erro?: string }) {
  const [itens, setItens] = useState<Item[]>([]);
  const atualizar = (chave: number, mudanca: Partial<Item>) =>
    setItens((l) => l.map((i) => (i.chave === chave ? ({ ...i, ...mudanca } as Item) : i)));
  const remover = (chave: number) => setItens((l) => l.filter((i) => i.chave !== chave));

  const json = JSON.stringify(itens, (k, v) => (k === "chave" ? undefined : v));

  return (
    <fieldset className="space-y-3 rounded-xl border p-4">
      <legend className="px-1 text-sm font-medium">Adicionar ou alterar prescrição</legend>
      <input type="hidden" name="prescricoes_json" value={itens.length ? json : ""} />
      {itens.map((i, n) => (
        <div key={i.chave} className="space-y-2 rounded-lg bg-muted/40 p-3" data-testid={`prescricao-${n}`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{i.acao === "nova" ? "Novo remédio" : "Mudar dose"}</span>
            <button type="button" onClick={() => remover(i.chave)} aria-label="Remover" className="p-1 text-muted-foreground hover:text-destructive">
              <Trash2 className="size-4" />
            </button>
          </div>
          {i.acao === "nova" ? (
            <>
              <Input aria-label="Remédio" placeholder="Remédio" className="h-11" value={i.medicamento}
                onChange={(e) => atualizar(i.chave, { medicamento: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <Input aria-label="Dose" placeholder="Dose (ex.: 50 mg)" className="h-11" value={i.dose}
                  onChange={(e) => atualizar(i.chave, { dose: e.target.value })} />
                <Input aria-label="Como tomar" placeholder="Como tomar" className="h-11" value={i.posologia}
                  onChange={(e) => atualizar(i.chave, { posologia: e.target.value })} />
              </div>
            </>
          ) : (
            <>
              <select aria-label="Remédio em uso" className="h-11 w-full rounded-lg border bg-background px-3" value={i.prescricao_id}
                onChange={(e) => atualizar(i.chave, { prescricao_id: e.target.value })}>
                <option value="">Escolha o remédio em uso</option>
                {emUso.map((p) => (
                  <option key={p.id} value={p.id}>{[p.medicamento, p.dose].filter(Boolean).join(" ")}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <Input aria-label="Nova dose" placeholder="Nova dose" className="h-11" value={i.nova_dose}
                  onChange={(e) => atualizar(i.chave, { nova_dose: e.target.value })} />
                <Input aria-label="Como tomar (opcional)" placeholder="Como tomar (opcional)" className="h-11" value={i.posologia}
                  onChange={(e) => atualizar(i.chave, { posologia: e.target.value })} />
              </div>
            </>
          )}
        </div>
      ))}
      {erro && <p className="text-sm text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-10"
          onClick={() => setItens((l) => [...l, { chave: ++seq, acao: "nova", medicamento: "", dose: "", posologia: "" }])}>
          <Plus /> Novo remédio
        </Button>
        {emUso.length > 0 && (
          <Button type="button" variant="outline" className="h-10"
            onClick={() => setItens((l) => [...l, { chave: ++seq, acao: "alterar", prescricao_id: "", nova_dose: "", posologia: "" }])}>
            Mudar dose
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">As prescrições ficam ligadas a esta consulta, com a data e o médico dela.</p>
    </fieldset>
  );
}
