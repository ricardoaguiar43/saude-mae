"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { entrarComSenha, type EstadoLoginSenha } from "./actions";

export function FormLoginSenha({ proximo }: { proximo?: string }) {
  const [estado, acao, enviando] = useActionState<EstadoLoginSenha, FormData>(entrarComSenha, {});
  const router = useRouter();
  useEffect(() => {
    if (estado.destino) router.replace(estado.destino);
  }, [estado, router]);
  return (
    <form action={acao} className="space-y-3" aria-label="Login de teste">
      <input type="hidden" name="proximo" value={proximo ?? ""} />
      <div className="space-y-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className="h-11" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="senha">Senha</Label>
        <Input id="senha" name="senha" type="password" autoComplete="current-password" required className="h-11" />
      </div>
      {estado.erro && <p role="alert" className="text-sm text-destructive">{estado.erro}</p>}
      <Button type="submit" variant="outline" className="h-11 w-full" disabled={enviando}>
        Entrar com senha (teste local)
      </Button>
    </form>
  );
}
