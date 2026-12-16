"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterSessao } from "@/lib/auth/sessao";
import type { ResultadoCotacao } from "@/lib/cotacao";
import { cotarNegociacao, esquemaAjustes, type Ajustes } from "@/lib/cotacao/servidor";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { etapaEncerrada, IDS_ETAPAS, type Etapa } from "@/lib/funil";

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
  if (etapaEncerrada(negociacao.etapa)) {
    return { ok: false, erro: "Negociação encerrada. Volte a etapa no funil para cotar de novo." };
  }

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
  revalidatePath("/negociacoes");
  return { ok: true, numero: data.numero };
}

const esquemaMover = z.object({
  etapa: z.enum(IDS_ETAPAS),
  motivo: z.string().trim().max(300, "Motivo muito longo (até 300 caracteres).").nullable(),
});

export type RespostaMover = { ok: true } | { ok: false; erro: string };

/**
 * Move a negociação no funil. Perdida exige o motivo; Venda exige uma cotação gerada.
 * Grava com o cliente do usuário: o RLS só deixa mexer nas próprias (ou admin).
 */
export async function moverEtapa(negociacaoId: string, etapa: Etapa, motivo: string | null): Promise<RespostaMover> {
  const { supabase } = await obterSessao();
  const lidos = esquemaMover.safeParse({ etapa, motivo });
  if (!lidos.success) return { ok: false, erro: lidos.error.issues[0]?.message ?? "Etapa inválida." };
  const dados = lidos.data;

  if (dados.etapa === "perdida" && (!dados.motivo || dados.motivo.length < 3)) {
    return { ok: false, erro: "Conte o motivo da perda." };
  }
  if (dados.etapa === "venda") {
    const { count } = await supabase
      .from("cotacoes")
      .select("id", { count: "exact", head: true })
      .eq("negociacao_id", negociacaoId)
      .eq("status", "ok");
    if (!count) return { ok: false, erro: "Gere uma cotação antes de marcar a venda." };
  }

  const { data, error } = await supabase
    .from("negociacoes")
    .update({ etapa: dados.etapa, motivo_perda: dados.etapa === "perdida" ? dados.motivo : null })
    .eq("id", negociacaoId)
    .select("id");
  if (error || !data?.length) return { ok: false, erro: "Não consegui mudar a etapa. Tente de novo." };

  revalidatePath(`/negociacoes/${negociacaoId}`);
  revalidatePath("/negociacoes");
  return { ok: true };
}
