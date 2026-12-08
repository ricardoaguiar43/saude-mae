"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { convidar, type EstadoConvite } from "./actions";

export function FormConvite() {
  const [estado, acao, enviando] = useActionState<EstadoConvite, FormData>(convidar, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado.ok) ref.current?.reset();
  }, [estado]);

  return (
    <form ref={ref} action={acao} className="space-y-3 rounded-xl border bg-background p-4">
      <h2 className="font-medium">Convidar</h2>
      <div className="space-y-1.5">
        <Label htmlFor="convite-email">E-mail Google</Label>
        <Input id="convite-email" name="email" type="email" required className="h-11" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="convite-nome">Nome</Label>
        <Input id="convite-nome" name="nome" className="h-11" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="convite-papel">Papel</Label>
        <select id="convite-papel" name="papel" defaultValue="editor" className="h-11 w-full rounded-lg border bg-background px-3">
          <option value="editor">Editor (lê e registra)</option>
          <option value="admin">Admin (também gerencia a família)</option>
        </select>
      </div>
      {estado.erro && <p role="alert" className="text-sm text-destructive">{estado.erro}</p>}
      {estado.ok && <p role="status" className="text-sm text-emerald-700">{estado.ok}</p>}
      <Button type="submit" className="h-11" disabled={enviando}>Convidar</Button>
    </form>
  );
}
