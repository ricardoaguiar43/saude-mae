import { ItemRegistro } from "@/components/ItemRegistro";
import { ROTA_DO_TIPO } from "@/lib/entidades";
import type { ItemLinha } from "@/lib/entidades/linha-do-tempo";
import { dataLocal, formatarData, formatarDataHora } from "@/lib/formato";

const ROTULOS: Record<string, string> = {
  consulta: "Consulta", exame: "Exame", prescricao: "Remédio", ocorrencia: "Ocorrência",
  condicao: "Condição", medico: "Médico", mensagem: "Mensagem do WhatsApp",
};

export function ItemLinhaDoTempo({ item }: { item: ItemLinha }) {
  const rota = ROTA_DO_TIPO[item.tipo];
  const data = item.data
    ? item.dia_inteiro || item.data_aproximada
      ? formatarData(dataLocal(item.data), item.data_aproximada)
      : formatarDataHora(item.data)
    : null;

  return (
    <ItemRegistro
      item={{
        tipo: item.tipo,
        rotulo: ROTULOS[item.tipo] ?? item.tipo,
        data,
        titulo: item.titulo,
        status: item.status,
        linhas: [item.resumo],
        trecho: item.trecho,
        via: item.via,
        href: rota ? `/${rota}/${item.id}` : null,
      }}
    />
  );
}
