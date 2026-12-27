"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterSessao } from "@/lib/auth/sessao";
import type { ResultadoCotacao } from "@/lib/cotacao";
import { cotarNegociacao, esquemaAjustes, gravarCotacao, type Ajustes } from "@/lib/cotacao/servidor";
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

  const { data, error } = await gravarCotacao(criarClienteAdmin(), negociacao.id, perfil, entrada, resultado);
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
