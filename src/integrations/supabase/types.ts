export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      agenda_bloqueios: {
        Row: {
          created_at: string
          created_by: string | null
          descricao: string | null
          fim: string
          id: string
          inicio: string
          motivo: string
          organization_id: string
          responsavel_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          fim: string
          id?: string
          inicio: string
          motivo?: string
          organization_id: string
          responsavel_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          fim?: string
          id?: string
          inicio?: string
          motivo?: string
          organization_id?: string
          responsavel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_bloqueios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_bloqueios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "funcionarios"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_config: {
        Row: {
          antecedencia_min_horas: number
          cancelamento_limite_horas: number
          created_at: string
          exigir_confirmacao: boolean
          id: string
          organization_id: string
          sinal_padrao: boolean
          sinal_valor_padrao: number
          updated_at: string
        }
        Insert: {
          antecedencia_min_horas?: number
          cancelamento_limite_horas?: number
          created_at?: string
          exigir_confirmacao?: boolean
          id?: string
          organization_id: string
          sinal_padrao?: boolean
          sinal_valor_padrao?: number
          updated_at?: string
        }
        Update: {
          antecedencia_min_horas?: number
          cancelamento_limite_horas?: number
          created_at?: string
          exigir_confirmacao?: boolean
          id?: string
          organization_id?: string
          sinal_padrao?: boolean
          sinal_valor_padrao?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_config_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agendamentos: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          cliente_id: string | null
          confirmado_em: string | null
          created_at: string
          created_by: string | null
          fim: string
          id: string
          inicio: string
          lancamento_id: string | null
          lembrete_enviado_em: string | null
          observacao: string | null
          organization_id: string
          origem: string
          responsavel_id: string | null
          servico_id: string | null
          sinal_solicitado: boolean
          sinal_status: string
          sinal_valor: number
          status: string
          titulo: string | null
          token_publico: string
          updated_at: string
          veiculo_id: string | null
        }
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          cliente_id?: string | null
          confirmado_em?: string | null
          created_at?: string
          created_by?: string | null
          fim: string
          id?: string
          inicio: string
          lancamento_id?: string | null
          lembrete_enviado_em?: string | null
          observacao?: string | null
          organization_id: string
          origem?: string
          responsavel_id?: string | null
          servico_id?: string | null
          sinal_solicitado?: boolean
          sinal_status?: string
          sinal_valor?: number
          status?: string
          titulo?: string | null
          token_publico?: string
          updated_at?: string
          veiculo_id?: string | null
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          cliente_id?: string | null
          confirmado_em?: string | null
          created_at?: string
          created_by?: string | null
          fim?: string
          id?: string
          inicio?: string
          lancamento_id?: string | null
          lembrete_enviado_em?: string | null
          observacao?: string | null
          organization_id?: string
          origem?: string
          responsavel_id?: string | null
          servico_id?: string | null
          sinal_solicitado?: boolean
          sinal_status?: string
          sinal_valor?: number
          status?: string
          titulo?: string | null
          token_publico?: string
          updated_at?: string
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "os_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "funcionarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "servicos_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      app_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      asaas_webhook_eventos: {
        Row: {
          erro: string | null
          event_id: string
          evento: string
          id: string
          payload: Json
          processado_em: string | null
          recebido_em: string
        }
        Insert: {
          erro?: string | null
          event_id: string
          evento: string
          id?: string
          payload?: Json
          processado_em?: string | null
          recebido_em?: string
        }
        Update: {
          erro?: string | null
          event_id?: string
          evento?: string
          id?: string
          payload?: Json
          processado_em?: string | null
          recebido_em?: string
        }
        Relationships: []
      }
      assinatura_pagamentos: {
        Row: {
          competencia: string
          created_at: string
          data_pagamento: string
          forma: string | null
          id: string
          observacao: string | null
          organization_id: string
          plano: Database["public"]["Enums"]["plan_tier"] | null
          provedor_pagamento_id: string | null
          registrado_por: string | null
          status: string | null
          valor: number
        }
        Insert: {
          competencia?: string
          created_at?: string
          data_pagamento?: string
          forma?: string | null
          id?: string
          observacao?: string | null
          organization_id: string
          plano?: Database["public"]["Enums"]["plan_tier"] | null
          provedor_pagamento_id?: string | null
          registrado_por?: string | null
          status?: string | null
          valor?: number
        }
        Update: {
          competencia?: string
          created_at?: string
          data_pagamento?: string
          forma?: string | null
          id?: string
          observacao?: string | null
          organization_id?: string
          plano?: Database["public"]["Enums"]["plan_tier"] | null
          provedor_pagamento_id?: string | null
          registrado_por?: string | null
          status?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "assinatura_pagamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      chamados_emergencia: {
        Row: {
          aceite_termos: boolean
          ano: string | null
          comprovante_url: string | null
          created_at: string
          descricao: string
          distancia_km: number | null
          endereco: string
          foto_url: string | null
          id: string
          lat: number | null
          lng: number | null
          luz_injecao: string | null
          modelo: string | null
          motor_gira: string | null
          nome: string
          observacao_interna: string | null
          organization_id: string
          painel_acende: string | null
          pegou_e_morreu: string | null
          placa: string | null
          status: string
          status_pagamento: string
          suspeita_bateria: string | null
          taxa: number
          token_publico: string
          updated_at: string
          veiculo: string
          whatsapp: string
        }
        Insert: {
          aceite_termos?: boolean
          ano?: string | null
          comprovante_url?: string | null
          created_at?: string
          descricao: string
          distancia_km?: number | null
          endereco: string
          foto_url?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          luz_injecao?: string | null
          modelo?: string | null
          motor_gira?: string | null
          nome: string
          observacao_interna?: string | null
          organization_id?: string
          painel_acende?: string | null
          pegou_e_morreu?: string | null
          placa?: string | null
          status?: string
          status_pagamento?: string
          suspeita_bateria?: string | null
          taxa?: number
          token_publico?: string
          updated_at?: string
          veiculo: string
          whatsapp: string
        }
        Update: {
          aceite_termos?: boolean
          ano?: string | null
          comprovante_url?: string | null
          created_at?: string
          descricao?: string
          distancia_km?: number | null
          endereco?: string
          foto_url?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          luz_injecao?: string | null
          modelo?: string | null
          motor_gira?: string | null
          nome?: string
          observacao_interna?: string | null
          organization_id?: string
          painel_acende?: string | null
          pegou_e_morreu?: string | null
          placa?: string | null
          status?: string
          status_pagamento?: string
          suspeita_bateria?: string | null
          taxa?: number
          token_publico?: string
          updated_at?: string
          veiculo?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamados_emergencia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          ativo: boolean
          cidade: string | null
          created_at: string
          email: string | null
          id: string
          nome: string
          observacoes: string | null
          organization_id: string
          telefone: string | null
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          cidade?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          organization_id?: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cidade?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          organization_id?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      convites_acesso: {
        Row: {
          aceito_em: string | null
          convidado_por: string | null
          created_at: string
          email: string
          expira_em: string
          funcionario_id: string | null
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          status: string
          user_id: string | null
        }
        Insert: {
          aceito_em?: string | null
          convidado_por?: string | null
          created_at?: string
          email: string
          expira_em?: string
          funcionario_id?: string | null
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          status?: string
          user_id?: string | null
        }
        Update: {
          aceito_em?: string | null
          convidado_por?: string | null
          created_at?: string
          email?: string
          expira_em?: string
          funcionario_id?: string | null
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_member_role"]
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convites_acesso_funcionario_id_fkey"
            columns: ["funcionario_id"]
            isOneToOne: false
            referencedRelation: "funcionarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_acesso_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      despesas: {
        Row: {
          categoria: string | null
          created_at: string
          data: string
          descricao: string
          id: string
          observacao: string | null
          organization_id: string
          valor: number
        }
        Insert: {
          categoria?: string | null
          created_at?: string
          data?: string
          descricao: string
          id?: string
          observacao?: string | null
          organization_id?: string
          valor?: number
        }
        Update: {
          categoria?: string | null
          created_at?: string
          data?: string
          descricao?: string
          id?: string
          observacao?: string | null
          organization_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "despesas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      emergencia_config: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          km_incluido: number
          oficina_lat: number | null
          oficina_lng: number | null
          organization_id: string
          pix_chave: string | null
          pix_nome: string | null
          taxa_00_03: number
          taxa_18_22: number
          taxa_22_00: number
          taxa_ate_18: number
          updated_at: string
          valor_km_adicional: number
          whatsapp_oficina: string | null
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          km_incluido?: number
          oficina_lat?: number | null
          oficina_lng?: number | null
          organization_id?: string
          pix_chave?: string | null
          pix_nome?: string | null
          taxa_00_03?: number
          taxa_18_22?: number
          taxa_22_00?: number
          taxa_ate_18?: number
          updated_at?: string
          valor_km_adicional?: number
          whatsapp_oficina?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          km_incluido?: number
          oficina_lat?: number | null
          oficina_lng?: number | null
          organization_id?: string
          pix_chave?: string | null
          pix_nome?: string | null
          taxa_00_03?: number
          taxa_18_22?: number
          taxa_22_00?: number
          taxa_ate_18?: number
          updated_at?: string
          valor_km_adicional?: number
          whatsapp_oficina?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "emergencia_config_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_movimentacoes: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          lancamento_id: string | null
          lancamento_item_id: string | null
          motivo: string | null
          organization_id: string
          produto_id: string
          quantidade: number
          saldo_apos: number
          tipo: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          lancamento_id?: string | null
          lancamento_item_id?: string | null
          motivo?: string | null
          organization_id: string
          produto_id: string
          quantidade: number
          saldo_apos: number
          tipo: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          lancamento_id?: string | null
          lancamento_item_id?: string | null
          motivo?: string | null
          organization_id?: string
          produto_id?: string
          quantidade?: number
          saldo_apos?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentacoes_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "os_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_lancamento_item_id_fkey"
            columns: ["lancamento_item_id"]
            isOneToOne: false
            referencedRelation: "lancamento_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_lancamento_item_id_fkey"
            columns: ["lancamento_item_id"]
            isOneToOne: false
            referencedRelation: "os_itens_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      expediente: {
        Row: {
          ativo: boolean
          created_at: string
          dia_semana: number
          fim: string
          id: string
          inicio: string
          organization_id: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          dia_semana: number
          fim: string
          id?: string
          inicio: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          dia_semana?: number
          fim?: string
          id?: string
          inicio?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      funcionarios: {
        Row: {
          ativo: boolean
          created_at: string
          email: string | null
          funcao: string | null
          id: string
          nome: string
          organization_id: string
          telefone: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          email?: string | null
          funcao?: string | null
          id?: string
          nome: string
          organization_id: string
          telefone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email?: string | null
          funcao?: string | null
          id?: string
          nome?: string
          organization_id?: string
          telefone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "funcionarios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamento_itens: {
        Row: {
          created_at: string
          custo_unitario: number
          id: string
          lancamento_id: string
          nome: string
          organization_id: string
          produto_id: string | null
          quantidade: number
          servico_id: string | null
          tipo: string
          valor: number
        }
        Insert: {
          created_at?: string
          custo_unitario?: number
          id?: string
          lancamento_id: string
          nome: string
          organization_id?: string
          produto_id?: string | null
          quantidade?: number
          servico_id?: string | null
          tipo?: string
          valor?: number
        }
        Update: {
          created_at?: string
          custo_unitario?: number
          id?: string
          lancamento_id?: string
          nome?: string
          organization_id?: string
          produto_id?: string | null
          quantidade?: number
          servico_id?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "lancamento_itens_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "os_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "servicos_catalogo"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos: {
        Row: {
          aprovacao_em: string | null
          aprovacao_motivo: string | null
          aprovacao_status: string | null
          cliente_id: string | null
          created_at: string
          data: string
          data_prevista_pagamento: string | null
          desconto: number
          descricao: string
          forma_pagamento: string | null
          id: string
          link_ativo: boolean
          numero: number | null
          observacoes: string | null
          organization_id: string
          pago: boolean
          placa: string | null
          responsavel_id: string | null
          servico: string | null
          situacao_pagamento: string | null
          status: string
          token_publico: string
          updated_at: string
          usou_scanner: boolean
          valor: number
          valor_recebido: number | null
          valor_scanner: number
          veiculo: string | null
          veiculo_id: string | null
        }
        Insert: {
          aprovacao_em?: string | null
          aprovacao_motivo?: string | null
          aprovacao_status?: string | null
          cliente_id?: string | null
          created_at?: string
          data?: string
          data_prevista_pagamento?: string | null
          desconto?: number
          descricao: string
          forma_pagamento?: string | null
          id?: string
          link_ativo?: boolean
          numero?: number | null
          observacoes?: string | null
          organization_id?: string
          pago?: boolean
          placa?: string | null
          responsavel_id?: string | null
          servico?: string | null
          situacao_pagamento?: string | null
          status?: string
          token_publico?: string
          updated_at?: string
          usou_scanner?: boolean
          valor?: number
          valor_recebido?: number | null
          valor_scanner?: number
          veiculo?: string | null
          veiculo_id?: string | null
        }
        Update: {
          aprovacao_em?: string | null
          aprovacao_motivo?: string | null
          aprovacao_status?: string | null
          cliente_id?: string | null
          created_at?: string
          data?: string
          data_prevista_pagamento?: string | null
          desconto?: number
          descricao?: string
          forma_pagamento?: string | null
          id?: string
          link_ativo?: boolean
          numero?: number | null
          observacoes?: string | null
          organization_id?: string
          pago?: boolean
          placa?: string | null
          responsavel_id?: string | null
          servico?: string | null
          situacao_pagamento?: string | null
          status?: string
          token_publico?: string
          updated_at?: string
          usou_scanner?: boolean
          valor?: number
          valor_recebido?: number | null
          valor_scanner?: number
          veiculo?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "funcionarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          template: string
          tipo: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          template: string
          tipo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          template?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          arquivada_em: string | null
          bairro: string | null
          cep: string | null
          cidade: string | null
          cnpj: string | null
          cnpj_digitos: string | null
          cpf: string | null
          cpf_digitos: string | null
          created_at: string
          documento_tipo: string | null
          email: string | null
          endereco: string | null
          endereco_complemento: string | null
          endereco_numero: string | null
          id: string
          meta_faturamento_mensal: number | null
          nome: string
          responsavel: string | null
          telefone: string | null
          tipo_negocio: string | null
          tipo_negocio_outro: string | null
          uf: string | null
          updated_at: string
          utm_tracking: Json | null
        }
        Insert: {
          arquivada_em?: string | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string | null
          cnpj_digitos?: string | null
          cpf?: string | null
          cpf_digitos?: string | null
          created_at?: string
          documento_tipo?: string | null
          email?: string | null
          endereco?: string | null
          endereco_complemento?: string | null
          endereco_numero?: string | null
          id?: string
          meta_faturamento_mensal?: number | null
          nome: string
          responsavel?: string | null
          telefone?: string | null
          tipo_negocio?: string | null
          tipo_negocio_outro?: string | null
          uf?: string | null
          updated_at?: string
          utm_tracking?: Json | null
        }
        Update: {
          arquivada_em?: string | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string | null
          cnpj_digitos?: string | null
          cpf?: string | null
          cpf_digitos?: string | null
          created_at?: string
          documento_tipo?: string | null
          email?: string | null
          endereco?: string | null
          endereco_complemento?: string | null
          endereco_numero?: string | null
          id?: string
          meta_faturamento_mensal?: number | null
          nome?: string
          responsavel?: string | null
          telefone?: string | null
          tipo_negocio?: string | null
          tipo_negocio_outro?: string | null
          uf?: string | null
          updated_at?: string
          utm_tracking?: Json | null
        }
        Relationships: []
      }
      os_anexos: {
        Row: {
          created_at: string
          etapa: string
          id: string
          lancamento_id: string
          legenda: string | null
          mime_type: string
          organization_id: string
          storage_path: string
          tamanho_bytes: number | null
          tipo_midia: string
          visivel_cliente: boolean
        }
        Insert: {
          created_at?: string
          etapa?: string
          id?: string
          lancamento_id: string
          legenda?: string | null
          mime_type?: string
          organization_id?: string
          storage_path: string
          tamanho_bytes?: number | null
          tipo_midia?: string
          visivel_cliente?: boolean
        }
        Update: {
          created_at?: string
          etapa?: string
          id?: string
          lancamento_id?: string
          legenda?: string | null
          mime_type?: string
          organization_id?: string
          storage_path?: string
          tamanho_bytes?: number | null
          tipo_midia?: string
          visivel_cliente?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "os_anexos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_anexos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "os_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_anexos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_features: {
        Row: {
          created_at: string
          descricao: string | null
          feature: string
          habilitado: boolean
          id: string
          plano: Database["public"]["Enums"]["plan_tier"]
        }
        Insert: {
          created_at?: string
          descricao?: string | null
          feature: string
          habilitado?: boolean
          id?: string
          plano: Database["public"]["Enums"]["plan_tier"]
        }
        Update: {
          created_at?: string
          descricao?: string | null
          feature?: string
          habilitado?: boolean
          id?: string
          plano?: Database["public"]["Enums"]["plan_tier"]
        }
        Relationships: []
      }
      produtos: {
        Row: {
          ativo: boolean
          categoria: string | null
          codigo_barras: string | null
          created_at: string
          estoque_minimo: number
          id: string
          nome: string
          observacao: string | null
          organization_id: string
          preco_custo: number
          preco_venda: number
          quantidade: number
          sku: string | null
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          categoria?: string | null
          codigo_barras?: string | null
          created_at?: string
          estoque_minimo?: number
          id?: string
          nome: string
          observacao?: string | null
          organization_id: string
          preco_custo?: number
          preco_venda?: number
          quantidade?: number
          sku?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          codigo_barras?: string | null
          created_at?: string
          estoque_minimo?: number
          id?: string
          nome?: string
          observacao?: string | null
          organization_id?: string
          preco_custo?: number
          preco_venda?: number
          quantidade?: number
          sku?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "produtos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          organization_id: string
          p256dh: string
          user_id: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          organization_id?: string
          p256dh: string
          user_id?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          organization_id?: string
          p256dh?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          permission: string
          role: Database["public"]["Enums"]["org_member_role"]
        }
        Insert: {
          created_at?: string
          id?: string
          permission: string
          role: Database["public"]["Enums"]["org_member_role"]
        }
        Update: {
          created_at?: string
          id?: string
          permission?: string
          role?: Database["public"]["Enums"]["org_member_role"]
        }
        Relationships: []
      }
      servicos_catalogo: {
        Row: {
          ativo: boolean
          categoria: string | null
          created_at: string
          descricao: string | null
          id: string
          nome: string
          organization_id: string
          tempo_estimado_min: number | null
          updated_at: string
          valor_padrao: number
        }
        Insert: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          organization_id?: string
          tempo_estimado_min?: number | null
          updated_at?: string
          valor_padrao?: number
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          organization_id?: string
          tempo_estimado_min?: number | null
          updated_at?: string
          valor_padrao?: number
        }
        Relationships: [
          {
            foreignKeyName: "servicos_catalogo_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      servicos_veiculo: {
        Row: {
          created_at: string
          data: string
          descricao: string
          id: string
          organization_id: string
          pago: boolean
          valor: number
          veiculo_id: string
        }
        Insert: {
          created_at?: string
          data?: string
          descricao: string
          id?: string
          organization_id?: string
          pago?: boolean
          valor?: number
          veiculo_id: string
        }
        Update: {
          created_at?: string
          data?: string
          descricao?: string
          id?: string
          organization_id?: string
          pago?: boolean
          valor?: number
          veiculo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "servicos_veiculo_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servicos_veiculo_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_history: {
        Row: {
          acao: string
          admin_email: string | null
          admin_user_id: string | null
          created_at: string
          detalhes: string | null
          id: string
          organization_id: string
          plano_anterior: Database["public"]["Enums"]["plan_tier"] | null
          plano_novo: Database["public"]["Enums"]["plan_tier"] | null
          status_anterior:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          status_novo: Database["public"]["Enums"]["subscription_status"] | null
        }
        Insert: {
          acao: string
          admin_email?: string | null
          admin_user_id?: string | null
          created_at?: string
          detalhes?: string | null
          id?: string
          organization_id: string
          plano_anterior?: Database["public"]["Enums"]["plan_tier"] | null
          plano_novo?: Database["public"]["Enums"]["plan_tier"] | null
          status_anterior?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          status_novo?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
        }
        Update: {
          acao?: string
          admin_email?: string | null
          admin_user_id?: string | null
          created_at?: string
          detalhes?: string | null
          id?: string
          organization_id?: string
          plano_anterior?: Database["public"]["Enums"]["plan_tier"] | null
          plano_novo?: Database["public"]["Enums"]["plan_tier"] | null
          status_anterior?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
          status_novo?:
            | Database["public"]["Enums"]["subscription_status"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancelada_em: string | null
          created_at: string
          data_inicio: string
          data_vencimento: string | null
          id: string
          metodo_pagamento: string | null
          observacoes: string | null
          organization_id: string
          periodo: string
          plano: Database["public"]["Enums"]["plan_tier"]
          provedor: string | null
          provedor_assinatura_id: string | null
          provedor_cliente_id: string | null
          proxima_cobranca: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          status_pagamento: string | null
          teste_fim: string | null
          ultimo_pagamento_em: string | null
          updated_at: string
          valor_mensal: number
        }
        Insert: {
          cancelada_em?: string | null
          created_at?: string
          data_inicio?: string
          data_vencimento?: string | null
          id?: string
          metodo_pagamento?: string | null
          observacoes?: string | null
          organization_id: string
          periodo?: string
          plano?: Database["public"]["Enums"]["plan_tier"]
          provedor?: string | null
          provedor_assinatura_id?: string | null
          provedor_cliente_id?: string | null
          proxima_cobranca?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          status_pagamento?: string | null
          teste_fim?: string | null
          ultimo_pagamento_em?: string | null
          updated_at?: string
          valor_mensal?: number
        }
        Update: {
          cancelada_em?: string | null
          created_at?: string
          data_inicio?: string
          data_vencimento?: string | null
          id?: string
          metodo_pagamento?: string | null
          observacoes?: string | null
          organization_id?: string
          periodo?: string
          plano?: Database["public"]["Enums"]["plan_tier"]
          provedor?: string | null
          provedor_assinatura_id?: string | null
          provedor_cliente_id?: string | null
          proxima_cobranca?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          status_pagamento?: string | null
          teste_fim?: string | null
          ultimo_pagamento_em?: string | null
          updated_at?: string
          valor_mensal?: number
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      utmify_envios: {
        Row: {
          created_at: string
          erro: string | null
          http_status: number | null
          id: string
          order_id: string
          organization_id: string | null
          origem: string
          payload: Json | null
          payment_method: string | null
          resposta: string | null
          status: string
          valor: number | null
        }
        Insert: {
          created_at?: string
          erro?: string | null
          http_status?: number | null
          id?: string
          order_id: string
          organization_id?: string | null
          origem?: string
          payload?: Json | null
          payment_method?: string | null
          resposta?: string | null
          status: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          erro?: string | null
          http_status?: number | null
          id?: string
          order_id?: string
          organization_id?: string | null
          origem?: string
          payload?: Json | null
          payment_method?: string | null
          resposta?: string | null
          status?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "utmify_envios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculos: {
        Row: {
          ano: number | null
          atributos: Json
          categoria: string | null
          chassi: string | null
          cliente: string | null
          cliente_id: string | null
          combustivel: string | null
          cor: string | null
          created_at: string
          id: string
          identificador: string | null
          km: number | null
          marca: string | null
          modelo: string | null
          municipio: string | null
          nome_item: string | null
          observacoes: string | null
          organization_id: string
          placa: string | null
          renavam: string | null
          tipo_item: string
          uf: string | null
          updated_at: string
        }
        Insert: {
          ano?: number | null
          atributos?: Json
          categoria?: string | null
          chassi?: string | null
          cliente?: string | null
          cliente_id?: string | null
          combustivel?: string | null
          cor?: string | null
          created_at?: string
          id?: string
          identificador?: string | null
          km?: number | null
          marca?: string | null
          modelo?: string | null
          municipio?: string | null
          nome_item?: string | null
          observacoes?: string | null
          organization_id?: string
          placa?: string | null
          renavam?: string | null
          tipo_item?: string
          uf?: string | null
          updated_at?: string
        }
        Update: {
          ano?: number | null
          atributos?: Json
          categoria?: string | null
          chassi?: string | null
          cliente?: string | null
          cliente_id?: string | null
          combustivel?: string | null
          cor?: string | null
          created_at?: string
          id?: string
          identificador?: string | null
          km?: number | null
          marca?: string | null
          modelo?: string | null
          municipio?: string | null
          nome_item?: string | null
          observacoes?: string | null
          organization_id?: string
          placa?: string | null
          renavam?: string | null
          tipo_item?: string
          uf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      verificacao_rate_limit: {
        Row: {
          chave: string
          janela: string
          tentativas: number
        }
        Insert: {
          chave: string
          janela: string
          tentativas?: number
        }
        Update: {
          chave?: string
          janela?: string
          tentativas?: number
        }
        Relationships: []
      }
    }
    Views: {
      os_itens_operacional: {
        Row: {
          created_at: string | null
          id: string | null
          lancamento_id: string | null
          nome: string | null
          organization_id: string | null
          produto_id: string | null
          quantidade: number | null
          servico_id: string | null
          tipo: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string | null
          lancamento_id?: string | null
          nome?: string | null
          organization_id?: string | null
          produto_id?: string | null
          quantidade?: number | null
          servico_id?: string | null
          tipo?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          lancamento_id?: string | null
          nome?: string | null
          organization_id?: string | null
          produto_id?: string | null
          quantidade?: number | null
          servico_id?: string | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamento_itens_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "os_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamento_itens_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "servicos_catalogo"
            referencedColumns: ["id"]
          },
        ]
      }
      os_operacional: {
        Row: {
          aprovacao_em: string | null
          aprovacao_motivo: string | null
          aprovacao_status: string | null
          cliente_id: string | null
          created_at: string | null
          data: string | null
          descricao: string | null
          id: string | null
          link_ativo: boolean | null
          numero: number | null
          observacoes: string | null
          organization_id: string | null
          pago: boolean | null
          placa: string | null
          responsavel_id: string | null
          servico: string | null
          status: string | null
          token_publico: string | null
          updated_at: string | null
          usou_scanner: boolean | null
          veiculo: string | null
          veiculo_id: string | null
        }
        Insert: {
          aprovacao_em?: string | null
          aprovacao_motivo?: string | null
          aprovacao_status?: string | null
          cliente_id?: string | null
          created_at?: string | null
          data?: string | null
          descricao?: string | null
          id?: string | null
          link_ativo?: boolean | null
          numero?: number | null
          observacoes?: string | null
          organization_id?: string | null
          pago?: boolean | null
          placa?: string | null
          responsavel_id?: string | null
          servico?: string | null
          status?: string | null
          token_publico?: string | null
          updated_at?: string | null
          usou_scanner?: boolean | null
          veiculo?: string | null
          veiculo_id?: string | null
        }
        Update: {
          aprovacao_em?: string | null
          aprovacao_motivo?: string | null
          aprovacao_status?: string | null
          cliente_id?: string | null
          created_at?: string | null
          data?: string | null
          descricao?: string | null
          id?: string | null
          link_ativo?: boolean | null
          numero?: number | null
          observacoes?: string | null
          organization_id?: string | null
          pago?: boolean | null
          placa?: string | null
          responsavel_id?: string | null
          servico?: string | null
          status?: string | null
          token_publico?: string | null
          updated_at?: string | null
          usou_scanner?: boolean | null
          veiculo?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "funcionarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos_operacional: {
        Row: {
          ativo: boolean | null
          categoria: string | null
          codigo_barras: string | null
          created_at: string | null
          estoque_minimo: number | null
          id: string | null
          nome: string | null
          observacao: string | null
          organization_id: string | null
          quantidade: number | null
          sku: string | null
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean | null
          categoria?: string | null
          codigo_barras?: string | null
          created_at?: string | null
          estoque_minimo?: number | null
          id?: string | null
          nome?: string | null
          observacao?: string | null
          organization_id?: string | null
          quantidade?: number | null
          sku?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          categoria?: string | null
          codigo_barras?: string | null
          created_at?: string | null
          estoque_minimo?: number | null
          id?: string | null
          nome?: string | null
          observacao?: string | null
          organization_id?: string | null
          quantidade?: number | null
          sku?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produtos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      agendamentos_no_periodo: {
        Args: { _fim: string; _inicio: string; _responsavel?: string }
        Returns: number
      }
      agendar_horario: {
        Args: {
          _cliente_id?: string
          _fim: string
          _id?: string
          _inicio: string
          _observacao?: string
          _responsavel_id?: string
          _servico_id?: string
          _status?: string
          _titulo?: string
          _veiculo_id?: string
        }
        Returns: string
      }
      can_access_org: { Args: { _org: string }; Returns: boolean }
      consumir_tentativa: {
        Args: { _chave: string; _janela: string; _limite: number }
        Returns: boolean
      }
      criar_convite_com_limite: {
        Args: {
          _email: string
          _funcionario_id?: string
          _role: Database["public"]["Enums"]["org_member_role"]
        }
        Returns: string
      }
      criar_os_do_agendamento: {
        Args: { _agendamento_id: string }
        Returns: string
      }
      current_org_id: { Args: never; Returns: string }
      current_org_role: {
        Args: { _user_id?: string }
        Returns: Database["public"]["Enums"]["org_member_role"]
      }
      default_org_id: { Args: never; Returns: string }
      definir_acesso_membro: {
        Args: { _ativo: boolean; _user_id: string }
        Returns: undefined
      }
      email_ja_cadastrado: { Args: { _email: string }; Returns: boolean }
      has_permission: {
        Args: { _permission: string; _user_id?: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id?: string }; Returns: boolean }
      limite_usuarios: { Args: { _org?: string }; Returns: number }
      movimentar_estoque: {
        Args: {
          _motivo?: string
          _produto_id: string
          _quantidade: number
          _tipo: string
        }
        Returns: number
      }
      ocupacao_acessos: { Args: { _org?: string }; Returns: number }
      org_ativa: { Args: { _org?: string }; Returns: boolean }
      org_tem_recurso: {
        Args: { _feature: string; _org?: string }
        Returns: boolean
      }
      plano_efetivo: {
        Args: { _org: string }
        Returns: Database["public"]["Enums"]["plan_tier"]
      }
      reconciliar_estoque_os: {
        Args: { _forcar_zero?: boolean; _lancamento_id: string }
        Returns: undefined
      }
      responder_agendamento_publico: {
        Args: { _acao: string; _token: string }
        Returns: string
      }
      sincronizar_vencimento_assinatura: {
        Args: { _org?: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "super_admin"
      org_member_role:
        | "owner"
        | "staff"
        | "gerente"
        | "mecanico"
        | "recepcao"
        | "financeiro"
      plan_tier: "basico" | "profissional" | "premium"
      subscription_status:
        | "teste"
        | "ativa"
        | "vencida"
        | "suspensa"
        | "cancelada"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin"],
      org_member_role: [
        "owner",
        "staff",
        "gerente",
        "mecanico",
        "recepcao",
        "financeiro",
      ],
      plan_tier: ["basico", "profissional", "premium"],
      subscription_status: [
        "teste",
        "ativa",
        "vencida",
        "suspensa",
        "cancelada",
      ],
    },
  },
} as const
