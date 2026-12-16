"use server";

import { redirect } from "next/navigation";
import { obterSessao } from "@/lib/auth/sessao";
import { ufsDaBase } from "@/lib/dados/ufs-da-base";
import { esquemaNovaNegociacao, type CampoNovaNegociacao, type EstadoNovaNegociacao } from "./esquema";

/** Grava a negociação (etapa Novo lead) e abre a página dela. */
export async function criarNegociacao(
  _anterior: EstadoNovaNegociacao,
  formulario: FormData,
): Promise<EstadoNovaNegociacao> {
  const { supabase, perfil } = await obterSessao();

  const bruto = Object.fromEntries(
    Object.keys(esquemaNovaNegociacao.shape).map((campo) => [campo, String(formulario.get(campo) ?? "")]),
  );
  const lido = esquemaNovaNegociacao.safeParse(bruto);
  if (!lido.success) {
    const erros: EstadoNovaNegociacao["erros"] = {};
    for (const problema of lido.error.issues) {
      const campo = problema.path[0] as CampoNovaNegociacao;
      erros[campo] ??= problema.message;
    }
    return { erros, mensagem: "Confira os campos marcados." };
  }
  const v = lido.data;

  if (!perfil.base_id) {
    return { erros: {}, mensagem: "Seu usuário não tem base. Peça ao administrador para definir." };
  }
  const ufs = await ufsDaBase(supabase, perfil.base_id);
  if (!ufs.includes(v.veiculo_uf)) {
    return { erros: { veiculo_uf: "Sua base não atende esse estado." }, mensagem: null };
  }

  const { data, error } = await supabase
    .from("negociacoes")
    .insert({
      cliente_nome: v.cliente_nome,
      cliente_celular: v.cliente_celular,
      cliente_email: v.cliente_email,
      veiculo_tipo: v.veiculo_tipo,
      veiculo_placa: v.veiculo_placa,
      veiculo_marca: v.veiculo_marca,
      veiculo_modelo: v.veiculo_modelo,
      veiculo_ano_modelo: v.veiculo_ano_modelo,
      veiculo_valor_fipe_centavos: v.veiculo_valor,
      veiculo_codigo_fipe: v.veiculo_codigo_fipe,
      veiculo_uf: v.veiculo_uf,
      base_id: perfil.base_id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { erros: {}, mensagem: "Não consegui salvar a negociação. Tente de novo." };
  }
  redirect(`/negociacoes/${data.id}`);
}
