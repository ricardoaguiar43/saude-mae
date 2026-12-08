"use client";

import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Indisponivel({ aoTentarDeNovo }: { aoTentarDeNovo?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
      <CloudOff className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-semibold">Serviço indisponível no momento</h1>
      <p className="text-sm text-muted-foreground">
        O banco de dados não respondeu. Seus registros estão guardados. Tente de novo em alguns minutos.
      </p>
      <Button className="h-11" onClick={() => (aoTentarDeNovo ? aoTentarDeNovo() : window.location.reload())}>
        Tentar de novo
      </Button>
    </div>
  );
}
