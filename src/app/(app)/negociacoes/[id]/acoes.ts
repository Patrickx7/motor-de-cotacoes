"use server";

import { revalidatePath } from "next/cache";
import { obterSessao } from "@/lib/auth/sessao";
import type { ResultadoCotacao } from "@/lib/cotacao";
import { cotarNegociacao, esquemaAjustes, type Ajustes } from "@/lib/cotacao/servidor";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export type RespostaSimulacao = { ok: true; resultado: ResultadoCotacao } | { ok: false; erro: string };

/** Recalcula com os ajustes da tela (plano, adicionais, cupom, adesão). Não grava nada. */
export async function simularCotacao(negociacaoId: string, ajustes: Ajustes): Promise<RespostaSimulacao> {
  const { supabase } = await obterSessao();
  const lidos = esquemaAjustes.safeParse(ajustes);
  if (!lidos.success) return { ok: false, erro: "Ajustes inválidos." };

  const cotada = await cotarNegociacao(supabase, negociacaoId, lidos.data);
  if (!cotada) return { ok: false, erro: "Negociação não encontrada." };
  return { ok: true, resultado: cotada.resultado };
}

export type RespostaGerar = { ok: true; numero: number } | { ok: false; erro: string };

/**
 * Gera a cotação (R26): calcula de novo no servidor e grava o retrato com a
 * chave secreta, porque o vendedor não pode inserir cotação direto (RLS).
 * Fora da tabela também é gravado, sem planos, com o motivo.
 */
export async function gerarCotacao(negociacaoId: string, ajustes: Ajustes): Promise<RespostaGerar> {
  const { supabase, perfil } = await obterSessao();
  const lidos = esquemaAjustes.safeParse(ajustes);
  if (!lidos.success) return { ok: false, erro: "Ajustes inválidos." };

  const cotada = await cotarNegociacao(supabase, negociacaoId, lidos.data);
  if (!cotada) return { ok: false, erro: "Negociação não encontrada." };
  const { negociacao, entrada, resultado } = cotada;

  if (resultado.status === "erro") return { ok: false, erro: resultado.mensagem };
  if (resultado.status === "ok" && !resultado.plano_escolhido) {
    return { ok: false, erro: "Escolha um plano antes de gerar a cotação." };
  }

  const escolhido =
    resultado.status === "ok" ? resultado.planos.find((p) => p.plano === resultado.plano_escolhido) : undefined;

  const admin = criarClienteAdmin();
  const { data, error } = await admin
    .from("cotacoes")
    .insert({
      negociacao_id: negociacao.id,
      criada_por: perfil.id,
      vendedor_nome: perfil.nome,
      vendedor_whatsapp: perfil.whatsapp,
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

  if (error || !data) return { ok: false, erro: "Não consegui gravar a cotação. Tente de novo." };

  // A negociação anda para "Cotação" no funil (se ainda era lead).
  if (negociacao.etapa === "novo_lead") {
    await supabase.from("negociacoes").update({ etapa: "cotacao" }).eq("id", negociacao.id);
  }
  revalidatePath(`/negociacoes/${negociacao.id}`);
  return { ok: true, numero: data.numero };
}
