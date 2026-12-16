"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Botão de um <form action>: fica desativado enquanto a ação roda, para um toque duplo não enviar duas vezes. */
export function BotaoEnviar(props: React.ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" disabled={pending || props.disabled} />;
}
