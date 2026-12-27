import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { carregarDadosParaCotar } from "@/lib/dados/carregar-dados";
import { CUPONS_VALIDOS, cotar } from "./motor";
import type { EntradaCotacao, ResultadoCotacao, ResultadoErro, TipoVeiculo } from "./tipos";

/** O que o vendedor ajusta na tela. Tudo o mais vem da negociação gravada. */
export const esquemaAjustes = z.object({
  plano: z.string().min(1).nullable(),
  adicionais: z.record(z.string(), z.array(z.string())),
  adesoes: z.record(z.string(), z.number().int().nonnegative()),
  cupom_pct: z
    .number()
    .nullable()
    .refine((c) => c === null || (CUPONS_VALIDOS as readonly number[]).includes(c), "Cupom inválido."),
});
export type Ajustes = z.infer<typeof esquemaAjustes>;

export const SEM_AJUSTES: Ajustes = { plano: null, adicionais: {}, adesoes: {}, cupom_pct: null };

export interface NegociacaoParaCotar {
  id: string;
  numero: number;
  etapa: string;
  base_id: string | null;
  veiculo_tipo: TipoVeiculo;
  veiculo_marca: string;
  veiculo_modelo: string;
  veiculo_ano_modelo: number | null;
  veiculo_valor_fipe_centavos: number;
  veiculo_uf: string | null;
}

/** Hoje no fuso de São Paulo, "AAAA-MM-DD" (a data da cotação). */
export function hojeEmSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/**
 * Cota a negociação com o motor. A negociação é lida com o cliente do usuário
 * (RLS: só a dele, ou admin) e a entrada é montada aqui, com os dados gravados:
 * a tela manda só os ajustes, então não dá para cotar outro veículo por fora.
 */
export async function cotarNegociacao(
  supabase: SupabaseClient,
  negociacaoId: string,
  ajustes: Ajustes,
): Promise<{ negociacao: NegociacaoParaCotar; entrada: EntradaCotacao; resultado: ResultadoCotacao } | null> {
  const { data: n } = await supabase
    .from("negociacoes")
    .select(
      "id, numero, etapa, base_id, veiculo_tipo, veiculo_marca, veiculo_modelo, veiculo_ano_modelo, veiculo_valor_fipe_centavos, veiculo_uf",
    )
    .eq("id", negociacaoId)
    .maybeSingle<NegociacaoParaCotar>();
  if (!n) return null;

  const entrada: EntradaCotacao = {
    data: hojeEmSaoPaulo(),
    base: n.base_id ?? "",
    uf: n.veiculo_uf,
    tipo: n.veiculo_tipo,
    marca: n.veiculo_marca,
    modelo: n.veiculo_modelo,
    ano_modelo: n.veiculo_ano_modelo,
    valor_fipe_centavos: Number(n.veiculo_valor_fipe_centavos),
    plano: ajustes.plano,
    adicionais: ajustes.adicionais,
    adesoes: ajustes.adesoes,
    cupom_pct: ajustes.cupom_pct,
  };

  const dados = await carregarDadosParaCotar(supabase, n.veiculo_marca);
  return { negociacao: n, entrada, resultado: cotar(entrada, dados) };
}

/** Grava o retrato da cotação (R26). Pede o cliente admin: o RLS não deixa o vendedor inserir. */
export function gravarCotacao(
  admin: SupabaseClient,
  negociacaoId: string,
  vendedor: { id: string; nome: string; whatsapp: string | null },
  entrada: EntradaCotacao,
  resultado: Exclude<ResultadoCotacao, ResultadoErro>,
) {
  const escolhido =
    resultado.status === "ok" ? resultado.planos.find((p) => p.plano === resultado.plano_escolhido) : undefined;

  return admin
    .from("cotacoes")
    .insert({
      negociacao_id: negociacaoId,
      criada_por: vendedor.id,
      vendedor_nome: vendedor.nome,
      vendedor_whatsapp: vendedor.whatsapp,
      base_id: entrada.base,
      status: resultado.status,
      motivo: resultado.status === "fora_da_tabela" ? resultado.motivo : null,
      regional_id: resultado.regional,
      tabela_id: resultado.tabela,
      categoria_id: resultado.categoria,
      faixa_de_centavos: resultado.status === "ok" ? resultado.faixa[0] : null,
      faixa_ate_centavos: resultado.status === "ok" ? resultado.faixa[1] : null,
      valor_fipe_centavos: entrada.valor_fipe_centavos,
      adesao_original_centavos: escolhido?.adesao_original_centavos ?? null,
      adesao_final_centavos: escolhido?.adesao_final_centavos ?? null,
      participacao_centavos: resultado.status === "ok" ? resultado.participacao.valor_centavos : null,
      cupom_pct: resultado.status === "ok" ? resultado.cupom_pct : null,
      plano_escolhido: escolhido?.plano ?? null,
      mensalidade_escolhida_centavos: escolhido?.mensalidade_final_centavos ?? null,
      valida_ate: resultado.status === "ok" ? resultado.valida_ate : null,
      entrada,
      resultado,
    })
    .select("numero")
    .single();
}
