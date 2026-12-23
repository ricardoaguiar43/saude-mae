
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "anexos": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"criado_em": string,"criado_por": string | null,"data_documento": string | null,"entidade_id": string,"entidade_tipo": string,"excluido_em": string | null,"id": string,"mime": string | null,"nome_arquivo": string,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"storage_path": string,"texto_extraido": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data_documento"?: string | null,"entidade_id": string,"entidade_tipo": string,"excluido_em"?: string | null,"id"?: string,"mime"?: string | null,"nome_arquivo": string,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"storage_path": string,"texto_extraido"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data_documento"?: string | null,"entidade_id"?: string,"entidade_tipo"?: string,"excluido_em"?: string | null,"id"?: string,"mime"?: string | null,"nome_arquivo"?: string,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"storage_path"?: string,"texto_extraido"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "anexos_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "anexos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    }
                  ]
                },"condicoes": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"criado_em": string,"criado_por": string | null,"data_aproximada": boolean,"desde": string,"excluido_em": string | null,"id": string,"medico_id": string | null,"nome": string,"observacoes": string | null,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"status": Database["public"]['Enums']["status_condicao"],"tipo": Database["public"]['Enums']["tipo_condicao"]
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data_aproximada"?: boolean,"desde": string,"excluido_em"?: string | null,"id"?: string,"medico_id"?: string | null,"nome": string,"observacoes"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"status"?: Database["public"]['Enums']["status_condicao"],"tipo"?: Database["public"]['Enums']["tipo_condicao"]
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data_aproximada"?: boolean,"desde"?: string,"excluido_em"?: string | null,"id"?: string,"medico_id"?: string | null,"nome"?: string,"observacoes"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"status"?: Database["public"]['Enums']["status_condicao"],"tipo"?: Database["public"]['Enums']["tipo_condicao"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "condicoes_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "condicoes_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "condicoes_medico_id_fkey"
      columns: ["medico_id"]
isOneToOne: false
      referencedRelation: "medicos"
      referencedColumns: ["id"]
    }
                  ]
                },"consultas": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"condutas": string | null,"criado_em": string,"criado_por": string | null,"data_aproximada": boolean,"data_hora": string,"excluido_em": string | null,"favorito": boolean,"id": string,"local": string | null,"medico_id": string | null,"modalidade": Database["public"]['Enums']["modalidade_consulta"],"motivo": string | null,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"resumo": string | null,"retorno_previsto": string | null,"status": Database["public"]['Enums']["status_consulta"]
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"condutas"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"data_aproximada"?: boolean,"data_hora": string,"excluido_em"?: string | null,"favorito"?: boolean,"id"?: string,"local"?: string | null,"medico_id"?: string | null,"modalidade"?: Database["public"]['Enums']["modalidade_consulta"],"motivo"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"resumo"?: string | null,"retorno_previsto"?: string | null,"status"?: Database["public"]['Enums']["status_consulta"]
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"condutas"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"data_aproximada"?: boolean,"data_hora"?: string,"excluido_em"?: string | null,"favorito"?: boolean,"id"?: string,"local"?: string | null,"medico_id"?: string | null,"modalidade"?: Database["public"]['Enums']["modalidade_consulta"],"motivo"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"resumo"?: string | null,"retorno_previsto"?: string | null,"status"?: Database["public"]['Enums']["status_consulta"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "consultas_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultas_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultas_medico_id_fkey"
      columns: ["medico_id"]
isOneToOne: false
      referencedRelation: "medicos"
      referencedColumns: ["id"]
    }
                  ]
                },"exames": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"categoria": string,"consulta_id": string | null,"criado_em": string,"criado_por": string | null,"data": string,"data_aproximada": boolean,"excluido_em": string | null,"id": string,"laboratorio_local": string | null,"medico_solicitante_id": string | null,"nome": string,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"resultado_resumo": string | null,"status": Database["public"]['Enums']["status_exame"]
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"categoria"?: string,"consulta_id"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"data": string,"data_aproximada"?: boolean,"excluido_em"?: string | null,"id"?: string,"laboratorio_local"?: string | null,"medico_solicitante_id"?: string | null,"nome": string,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"resultado_resumo"?: string | null,"status"?: Database["public"]['Enums']["status_exame"]
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"categoria"?: string,"consulta_id"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"data"?: string,"data_aproximada"?: boolean,"excluido_em"?: string | null,"id"?: string,"laboratorio_local"?: string | null,"medico_solicitante_id"?: string | null,"nome"?: string,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"resultado_resumo"?: string | null,"status"?: Database["public"]['Enums']["status_exame"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "exames_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exames_consulta_id_fkey"
      columns: ["consulta_id"]
isOneToOne: false
      referencedRelation: "consultas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exames_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exames_medico_solicitante_id_fkey"
      columns: ["medico_solicitante_id"]
isOneToOne: false
      referencedRelation: "medicos"
      referencedColumns: ["id"]
    }
                  ]
                },"historico_alteracoes": {
                  Row: {
                    "antes": NonNullable<Json>,"depois": Json | null,"em": string,"id": number,"operacao": string,"por": string | null,"registro_id": string,"tabela": string
                  }
                  ComputedFields: never
                  Insert: {
                    "antes": NonNullable<Json>,"depois"?: Json | null,"em"?: string,"id"?: never,"operacao": string,"por"?: string | null,"registro_id": string,"tabela": string
                  }
                  Update: {
                    "antes"?: NonNullable<Json>,"depois"?: Json | null,"em"?: string,"id"?: never,"operacao"?: string,"por"?: string | null,"registro_id"?: string,"tabela"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "historico_alteracoes_por_fkey"
      columns: ["por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    }
                  ]
                },"lembretes_enviados": {
                  Row: {
                    "entidade_id": string,"entidade_tipo": string,"enviado_em": string | null,"erro": string | null,"id": string,"membro_id": string,"tentado_em": string
                  }
                  ComputedFields: never
                  Insert: {
                    "entidade_id": string,"entidade_tipo": string,"enviado_em"?: string | null,"erro"?: string | null,"id"?: string,"membro_id": string,"tentado_em"?: string
                  }
                  Update: {
                    "entidade_id"?: string,"entidade_tipo"?: string,"enviado_em"?: string | null,"erro"?: string | null,"id"?: string,"membro_id"?: string,"tentado_em"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lembretes_enviados_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    }
                  ]
                },"medicos": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"criado_em": string,"criado_por": string | null,"crm": string | null,"email": string | null,"especialidade": string | null,"excluido_em": string | null,"favorito": boolean,"id": string,"local": string | null,"nome": string,"observacoes": string | null,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"telefone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"crm"?: string | null,"email"?: string | null,"especialidade"?: string | null,"excluido_em"?: string | null,"favorito"?: boolean,"id"?: string,"local"?: string | null,"nome": string,"observacoes"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"telefone"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"crm"?: string | null,"email"?: string | null,"especialidade"?: string | null,"excluido_em"?: string | null,"favorito"?: boolean,"id"?: string,"local"?: string | null,"nome"?: string,"observacoes"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"telefone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "medicos_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medicos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    }
                  ]
                },"membros": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"criado_em": string,"email": string,"id": string,"nome": string | null,"papel": Database["public"]['Enums']["papel_membro"],"recebe_lembretes": boolean,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"email": string,"id"?: string,"nome"?: string | null,"papel"?: Database["public"]['Enums']["papel_membro"],"recebe_lembretes"?: boolean,"user_id"?: string | null
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"email"?: string,"id"?: string,"nome"?: string | null,"papel"?: Database["public"]['Enums']["papel_membro"],"recebe_lembretes"?: boolean,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"mensagens_importadas": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"autor": string | null,"busca": unknown,"criado_em": string,"criado_por": string | null,"data_hora": string,"entidade_id": string | null,"entidade_tipo": string | null,"excluido_em": string | null,"id": string,"midia_ref": string | null,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"texto": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"autor"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data_hora": string,"entidade_id"?: string | null,"entidade_tipo"?: string | null,"excluido_em"?: string | null,"id"?: string,"midia_ref"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"texto"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"autor"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data_hora"?: string,"entidade_id"?: string | null,"entidade_tipo"?: string | null,"excluido_em"?: string | null,"id"?: string,"midia_ref"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"texto"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "mensagens_importadas_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mensagens_importadas_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    }
                  ]
                },"ocorrencias": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"criado_em": string,"criado_por": string | null,"data": string,"data_aproximada": boolean,"descricao": string,"excluido_em": string | null,"fim": string | null,"id": string,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"tipo": Database["public"]['Enums']["tipo_ocorrencia"]
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data": string,"data_aproximada"?: boolean,"descricao": string,"excluido_em"?: string | null,"fim"?: string | null,"id"?: string,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_ocorrencia"]
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"data"?: string,"data_aproximada"?: boolean,"descricao"?: string,"excluido_em"?: string | null,"fim"?: string | null,"id"?: string,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_ocorrencia"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "ocorrencias_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ocorrencias_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    }
                  ]
                },"pendencias": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"consulta_id": string | null,"criado_em": string,"criado_por": string | null,"detalhes": string | null,"excluido_em": string | null,"id": string,"medico_id": string | null,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"prazo": string | null,"resolvida_em": string | null,"status": Database["public"]['Enums']["status_pendencia"],"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"consulta_id"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"detalhes"?: string | null,"excluido_em"?: string | null,"id"?: string,"medico_id"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"prazo"?: string | null,"resolvida_em"?: string | null,"status"?: Database["public"]['Enums']["status_pendencia"],"titulo": string
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"consulta_id"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"detalhes"?: string | null,"excluido_em"?: string | null,"id"?: string,"medico_id"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"prazo"?: string | null,"resolvida_em"?: string | null,"status"?: Database["public"]['Enums']["status_pendencia"],"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pendencias_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_consulta_id_fkey"
      columns: ["consulta_id"]
isOneToOne: false
      referencedRelation: "consultas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pendencias_medico_id_fkey"
      columns: ["medico_id"]
isOneToOne: false
      referencedRelation: "medicos"
      referencedColumns: ["id"]
    }
                  ]
                },"prescricoes": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"busca": unknown,"condicao": string | null,"consulta_id": string | null,"criado_em": string,"criado_por": string | null,"data_aproximada": boolean,"dose": string | null,"excluido_em": string | null,"fim": string | null,"id": string,"inicio": string | null,"medicamento": string,"medico_id": string | null,"motivo": string | null,"observacoes": string | null,"origem": Database["public"]['Enums']["origem_registro"],"origem_ref": string | null,"posologia": string | null,"principio_ativo": string | null,"substitui_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"condicao"?: string | null,"consulta_id"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"data_aproximada"?: boolean,"dose"?: string | null,"excluido_em"?: string | null,"fim"?: string | null,"id"?: string,"inicio"?: string | null,"medicamento": string,"medico_id"?: string | null,"motivo"?: string | null,"observacoes"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"posologia"?: string | null,"principio_ativo"?: string | null,"substitui_id"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"condicao"?: string | null,"consulta_id"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"data_aproximada"?: boolean,"dose"?: string | null,"excluido_em"?: string | null,"fim"?: string | null,"id"?: string,"inicio"?: string | null,"medicamento"?: string,"medico_id"?: string | null,"motivo"?: string | null,"observacoes"?: string | null,"origem"?: Database["public"]['Enums']["origem_registro"],"origem_ref"?: string | null,"posologia"?: string | null,"principio_ativo"?: string | null,"substitui_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "prescricoes_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_consulta_id_fkey"
      columns: ["consulta_id"]
isOneToOne: false
      referencedRelation: "consultas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "membros"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_medico_id_fkey"
      columns: ["medico_id"]
isOneToOne: false
      referencedRelation: "medicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_substitui_id_fkey"
      columns: ["substitui_id"]
isOneToOne: false
      referencedRelation: "prescricoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_substitui_id_fkey"
      columns: ["substitui_id"]
isOneToOne: false
      referencedRelation: "prescricoes_em_uso"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "linha_do_tempo": {
                  Row: {
                    "criado_em": string | null,"data": string | null,"data_aproximada": boolean | null,"dia_inteiro": boolean | null,"id": string | null,"resumo": string | null,"status": string | null,"tipo": string | null,"titulo": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"prescricoes_em_uso": {
                  Row: {
                    "atualizado_em": string,"condicao": string | null,"consulta_id": string | null,"criado_em": string,"data_aproximada": boolean,"dose": string | null,"id": string,"inicio": string | null,"medicamento": string,"medico_id": string | null,"medico_nome": string | null,"motivo": string | null,"observacoes": string | null,"posologia": string | null,"principio_ativo": string | null,"substitui_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "prescricoes_consulta_id_fkey"
      columns: ["consulta_id"]
isOneToOne: false
      referencedRelation: "consultas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_medico_id_fkey"
      columns: ["medico_id"]
isOneToOne: false
      referencedRelation: "medicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_substitui_id_fkey"
      columns: ["substitui_id"]
isOneToOne: false
      referencedRelation: "prescricoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prescricoes_substitui_id_fkey"
      columns: ["substitui_id"]
isOneToOne: false
      referencedRelation: "prescricoes_em_uso"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "alterar_dose":
{ Args: { "consulta_id": string,"data": string,"medico_id": string,"motivo": string,"nova_dose": string,"posologia": string,"prescricao_id": string }; Returns: string
                           },
"buscar":
{ Args: { "ate"?: string,"de"?: string,"termo": string,"tipos"?: (string)[] }; Returns: {
              "data": string,"id": string,"relevancia": number,"resumo": string,"tipo": string,"titulo": string,"trecho": string,"via": string
            }[]
                           },
"f_unaccent":
{ Args: { "texto": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_membro_ativo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"membro_atual":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"tipo_da_tabela":
{ Args: { "tabela": string }; Returns: string
                           }
          }
          Enums: {
            "modalidade_consulta": "presencial"|"tele","origem_registro": "app"|"importacao","papel_membro": "admin"|"editor","status_condicao": "ativa"|"resolvida","status_consulta": "agendada"|"realizada"|"cancelada","status_exame": "agendado"|"realizado"|"cancelado","status_pendencia": "aberta"|"resolvida","tipo_condicao": "diagnostico"|"alergia","tipo_ocorrencia": "internacao"|"queda"|"sintoma"|"pronto_socorro"|"vacina"|"outro"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "modalidade_consulta": ["presencial", "tele"],"origem_registro": ["app", "importacao"],"papel_membro": ["admin", "editor"],"status_condicao": ["ativa", "resolvida"],"status_consulta": ["agendada", "realizada", "cancelada"],"status_exame": ["agendado", "realizado", "cancelado"],"status_pendencia": ["aberta", "resolvida"],"tipo_condicao": ["diagnostico", "alergia"],"tipo_ocorrencia": ["internacao", "queda", "sintoma", "pronto_socorro", "vacina", "outro"]
          }
        }
} as const
