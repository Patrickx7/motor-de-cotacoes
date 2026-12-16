import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { carregarDadosParaCotar } from "@/lib/dados/carregar-dados";
import { CUPONS_VALIDOS, cotar } from "./motor";
import type { EntradaCotacao, ResultadoCotacao, TipoVeiculo } from "./tipos";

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
