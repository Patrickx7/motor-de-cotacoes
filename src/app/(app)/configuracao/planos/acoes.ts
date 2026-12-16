"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarId, primeiroIdLivre } from "@/lib/configuracao";
import type { EstadoDoFormulario, ResultadoDaAcao } from "../estado";
import { estadoComErros, falha, lista, mensagemDoBanco, texto } from "../servidor";

const esquema = z.object({
  nome: z.string().trim().min(2, "Escreva o nome do plano.").max(60, "Use até 60 caracteres."),
  descricao: z.string().trim().max(160, "Use até 160 caracteres."),
  tipo_veiculo: z.enum(["", "carro", "moto", "caminhao"]),
  ordem: z.coerce.number({ error: "Use um número." }).int("Use um número inteiro.").min(0).max(9999),
  regionais: z.array(z.string()),
});

const LISTA = "/configuracao/planos";

/** Dados do plano e as regionais em que é vendido. Novo plano vai para a página dele. */
export async function salvarPlano(
  id: string | null,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = esquema.safeParse({
    nome: texto(dados, "nome"),
    descricao: texto(dados, "descricao"),
    tipo_veiculo: texto(dados, "tipo_veiculo"),
    ordem: texto(dados, "ordem") || "0",
    regionais: lista(dados, "regionais"),
  });
  if (!lido.success) return estadoComErros(lido.error);
  const v = lido.data;
  const campos = {
    nome: v.nome,
    descricao: v.descricao || null,
    tipo_veiculo: v.tipo_veiculo || null,
    ordem: v.ordem,
  };

  let plano = id;
  if (!plano) {
    const sugerido = criarId(v.nome);
    if (!sugerido) return falha("Confira os campos marcados.", { nome: "Use letras ou números no nome." });
    const { data: existentes } = await supabase.from("planos").select("id");
    plano = primeiroIdLivre(sugerido, (existentes ?? []).map((p) => p.id));
    const { error } = await supabase.from("planos").insert({ id: plano, ...campos });
    if (error) return falha(mensagemDoBanco(error, "Não consegui criar o plano."));
  } else {
    const { data, error } = await supabase.from("planos").update(campos).eq("id", plano).select("id");
    if (error || !data?.length) return falha(mensagemDoBanco(error, "Não consegui salvar o plano."));
  }

  if (v.regionais.length) {
    const { error } = await supabase
      .from("plano_regionais")
      .upsert(v.regionais.map((regional_id) => ({ plano_id: plano, regional_id })), { ignoreDuplicates: true });
    if (error) return falha(mensagemDoBanco(error, "O plano foi salvo, mas não consegui gravar as regionais."));
  }
  let sobra = supabase.from("plano_regionais").delete().eq("plano_id", plano);
  if (v.regionais.length) sobra = sobra.not("regional_id", "in", `(${v.regionais.join(",")})`);
  const { error: erroSobra } = await sobra;
  if (erroSobra) return falha(mensagemDoBanco(erroSobra, "Não consegui tirar as regionais desmarcadas."));

  revalidatePath(LISTA);
  if (!id) redirect(`${LISTA}/${plano}`);
  revalidatePath(`${LISTA}/${plano}`);
  return { ok: true, mensagem: "Plano salvo.", erros: {} };
}

const esquemaComposicao = z.object({
  servicos: z
    .array(z.object({ servico: z.string().min(1), detalhe: z.string().trim().max(200).nullable() }))
    .refine((s) => new Set(s.map((x) => x.servico)).size === s.length, "Há serviço repetido."),
  adicionais: z
    .array(z.object({ adicional: z.string().min(1), preco_centavos: z.number().int().min(0).max(10_000_000) }))
    .refine((a) => new Set(a.map((x) => x.adicional)).size === a.length, "Há adicional repetido."),
});

export type Composicao = z.infer<typeof esquemaComposicao>;

/** Serviços e adicionais do plano numa regional (gravados de uma vez, no banco). */
export async function salvarComposicao(plano: string, regional: string, composicao: Composicao): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const lido = esquemaComposicao.safeParse(composicao);
  if (!lido.success) return { ok: false, erro: lido.error.issues[0]?.message ?? "Confira a composição." };

  const { error } = await supabase.rpc("salvar_composicao", {
    p_plano: plano,
    p_regional: regional,
    p_servicos: lido.data.servicos,
    p_adicionais: lido.data.adicionais,
  });
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui salvar a composição. Nada foi alterado.") };
  revalidatePath(LISTA);
  revalidatePath(`${LISTA}/${plano}`);
  return { ok: true };
}

export async function excluirPlano(id: string): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { count } = await supabase
    .from("faixa_mensalidades")
    .select("plano_id", { count: "exact", head: true })
    .eq("plano_id", id);
  if (count) return { ok: false, erro: "O plano tem mensalidades nas tabelas de preço: tire das tabelas antes." };
  const { error } = await supabase.from("planos").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui excluir o plano.") };
  revalidatePath(LISTA);
  redirect(LISTA);
}
