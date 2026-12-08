"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function BotaoExcluir({ acao, rotulo = "Excluir" }: { acao: () => Promise<string>; rotulo?: string }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [pendente, iniciar] = useTransition();

  if (!confirmando) {
    return (
      <Button type="button" variant="ghost" className="h-10 text-destructive" onClick={() => setConfirmando(true)}>
        {rotulo}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2">
      <span className="text-sm">Excluir este registro? Ele sai das telas, mas fica no histórico.</span>
      <Button type="button" variant="destructive" className="h-10" disabled={pendente} onClick={() => iniciar(async () => router.push(await acao()))}>
        Confirmar exclusão
      </Button>
      <Button type="button" variant="ghost" className="h-10" onClick={() => setConfirmando(false)}>
        Cancelar
      </Button>
    </div>
  );
}
