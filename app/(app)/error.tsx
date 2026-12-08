"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Indisponivel } from "@/components/Indisponivel";

function pareceConexao(erro: unknown): boolean {
  const msg = erro instanceof Error ? `${erro.name} ${erro.message}`.toLowerCase() : String(erro).toLowerCase();
  return /supabase_indisponivel|fetch failed|failed to fetch|econnrefused|network|timeout/.test(msg);
}

export default function ErroApp({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  if (pareceConexao(error)) return <Indisponivel aoTentarDeNovo={retry} />;

  return (
    <div role="alert" className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">Algo deu errado</h1>
      <p className="text-sm text-muted-foreground">Não foi possível mostrar esta tela.</p>
      <Button className="h-11" onClick={() => retry()}>
        Tentar de novo
      </Button>
    </div>
  );
}
