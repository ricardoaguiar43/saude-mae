// Definições serializáveis (usadas também em Client Components) dos campos de cada entidade.

export type TipoCampo =
  | "texto"
  | "textoLongo"
  | "data"
  | "dataHora"
  | "select"
  | "medico"
  | "consulta"
  | "email"
  | "tel"
  /** Caixa "Condicional" que, marcada, abre o texto da condição. */
  | "condicional";

export type Opcao = { valor: string; rotulo: string };

export type Campo = {
  nome: string;
  rotulo: string;
  tipo: TipoCampo;
  obrigatorio?: boolean;
  /** Campos essenciais aparecem primeiro; os demais ficam em "Mostrar mais". */
  essencial?: boolean;
  opcoes?: Opcao[];
  padrao?: string;
  ajuda?: string;
  /** Endereços (um por linha): no detalhe, cada um ganha os botões de rota. */
  mapa?: boolean;
};

export type NomeEntidade = "medicos" | "consultas" | "exames" | "prescricoes" | "condicoes" | "ocorrencias" | "pendencias";

export const ENTIDADES: NomeEntidade[] = ["medicos", "consultas", "exames", "prescricoes", "condicoes", "ocorrencias", "pendencias"];

export function ehEntidade(x: string): x is NomeEntidade {
  return (ENTIDADES as string[]).includes(x);
}

export type DefEntidade = {
  nome: NomeEntidade;
  singular: string;
  plural: string;
  /** Artigo para "Nova consulta" / "Novo exame". */
  novo: string;
  /** Tipo usado na linha do tempo e na busca. */
  tipo: "medico" | "consulta" | "exame" | "prescricao" | "condicao" | "ocorrencia" | "pendencia";
  temDataAproximada: boolean;
  campos: Campo[];
};
