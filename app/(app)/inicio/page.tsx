import { Cabecalho } from "@/components/Cabecalho";
import { obterMembro } from "@/lib/auth/sessao";

export default async function InicioPage() {
  const membro = await obterMembro();
  return (
    <>
      <Cabecalho titulo="Início" subtitulo={`Olá, ${membro.nome ?? membro.email}.`} />
    </>
  );
}
