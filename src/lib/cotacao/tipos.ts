// Tipos do motor de cotações. Os dados têm a mesma forma do dados.json;
// dinheiro é sempre inteiro, em centavos, e datas são "AAAA-MM-DD".

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export interface Base {
  id: string;
  nome: string;
  publico?: string;
  regionais: string[];
}

export interface Categoria {
  id: string;
  nome: string;
  tipo_veiculo: TipoVeiculo;
  desempate: number;
}

export interface Servico {
  id: string;
  nome: string;
  tipo?: string;
}

export interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

export interface ItemServico {
  servico: string;
  detalhe?: string | null;
}

export interface ItemAdicional {
  adicional: string;
  preco_centavos: number;
}

export interface Composicao {
  servicos: ItemServico[];
  adicionais: ItemAdicional[];
}

export interface Plano {
  id: string;
  nome: string;
  descricao?: string;
  tipo_veiculo?: TipoVeiculo;
  ordem: number;
  regionais: string[];
  composicao: Record<string, Composicao>;
}

export type Participacao =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export interface Faixa {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: Participacao;
  cobra_rastreador: boolean;
  /** plano id → mensalidade de tabela, em centavos */
  mensalidades: Record<string, number>;
}

export interface Tabela {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  teto_centavos?: Record<string, number>;
  faixas: Faixa[];
}

export interface MarcaNaLista {
  marca: string;
  ano_minimo: number | null;
  /** começo do nome do modelo */
  familias: string[];
  /** nome exato do modelo */
  versoes: string[];
}

/** lista de veículos → categoria → marcas */
export type ListasDeVeiculos = Record<string, Record<string, MarcaNaLista[]>>;

export interface DadosCotacao {
  regionais: Regional[];
  bases: Base[];
  categorias: Categoria[];
  servicos: Servico[];
  adicionais: Adicional[];
  planos: Plano[];
  tabelas: Tabela[];
  /**
   * Pode vir completa (testes) ou só com a marca cotada (servidor):
   * o motor só olha as entradas da marca do veículo.
   */
  listas_de_veiculos: ListasDeVeiculos;
}

export interface EntradaCotacao {
  data: string;
  base: string;
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  plano?: string | null;
  /** plano id → adicionais marcados */
  adicionais?: Record<string, string[]>;
  /** plano id → adesão combinada, em centavos */
  adesoes?: Record<string, number>;
  cupom_pct?: number | null;
}

export type CodigoErro =
  | "entrada_invalida"
  | "base_inexistente"
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoForaDaTabela =
  | "nao_coberto"
  | "ano_nao_coberto"
  | "sem_faixa"
  | "acima_do_teto";

export interface ResultadoErro {
  status: "erro";
  codigo: CodigoErro;
  mensagem: string;
}

export interface ResultadoForaDaTabela {
  status: "fora_da_tabela";
  regional: string;
  regional_nome: string;
  tabela: string;
  tabela_nome: string;
  categoria: string | null;
  categoria_nome: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  /** só em acima_do_teto */
  teto_centavos: number | null;
  /** só em ano_nao_coberto: ano a partir do qual cobre */
  cobre_desde: number | null;
}

export interface ServicoDoPlano {
  id: string;
  nome: string;
  detalhe: string | null;
  /** "Nome — detalhe", como aparece na proposta */
  texto: string;
}

export interface AdicionalDoPlano {
  id: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
}

export interface PlanoCotado {
  plano: string;
  nome: string;
  descricao: string | null;
  selecionado: boolean;
  servicos: ServicoDoPlano[];
  qtd_servicos: number;
  adicionais_oferecidos: AdicionalDoPlano[];
  adicionais_marcados: string[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

export interface ResultadoOk {
  status: "ok";
  regional: string;
  regional_nome: string;
  tabela: string;
  tabela_nome: string;
  categoria: string;
  categoria_nome: string;
  faixa: [number, number];
  participacao: {
    tipo: "fixa" | "percentual";
    bps: number | null;
    valor_centavos: number;
  };
  cobra_rastreador: boolean;
  cupom_pct: number | null;
  plano_escolhido: string | null;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  planos: PlanoCotado[];
  valida_ate: string;
}

export type ResultadoCotacao =
  | ResultadoErro
  | ResultadoForaDaTabela
  | ResultadoOk;
