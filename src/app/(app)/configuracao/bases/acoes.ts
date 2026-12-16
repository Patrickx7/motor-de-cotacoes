"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarId, primeiroIdLivre } from "@/lib/configuracao";
import type { EstadoDoFormulario, ResultadoDaAcao } from "../estado";
import { estadoComErros, falha, lista, mensagemDoBanco, texto } from "../servidor";

const esquema = z.object({
  nome: z.string().trim().min(2, "Escreva o nome da base."),
  publico: z.enum(["interno", "externo"], { error: "Escolha o público." }),
  regionais: z.array(z.string()).min(1, "Marque pelo menos uma regional."),
});

const LISTA = "/configuracao/bases";

/** Cria (id null) ou altera uma base e as regionais que ela atende. */
export async function salvarBase(
  id: string | null,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = esquema.safeParse({
    nome: texto(dados, "nome"),
    publico: texto(dados, "publico"),
    regionais: lista(dados, "regionais"),
  });
  if (!lido.success) return estadoComErros(lido.error);
  const { nome, publico, regionais } = lido.data;

  let base = id;
  if (!base) {
    const sugerido = criarId(nome);
    if (!sugerido) return falha("Confira os campos marcados.", { nome: "Use letras ou números no nome." });
    const { data: existentes } = await supabase.from("bases").select("id");
    base = primeiroIdLivre(sugerido, (existentes ?? []).map((b) => b.id));
    const { error } = await supabase.from("bases").insert({ id: base, nome, publico });
    if (error) return falha(mensagemDoBanco(error, "Não consegui criar a base."));
  } else {
    const { data, error } = await supabase.from("bases").update({ nome, publico }).eq("id", base).select("id");
    if (error || !data?.length) return falha(mensagemDoBanco(error, "Não consegui salvar a base."));
  }

  // Primeiro garante as marcadas, depois tira as desmarcadas: a base nunca fica sem regional no meio.
  const { error: erroNovas } = await supabase
    .from("base_regionais")
    .upsert(regionais.map((regional_id) => ({ base_id: base, regional_id })), { ignoreDuplicates: true });
  if (erroNovas) return falha(mensagemDoBanco(erroNovas, "A base foi salva, mas não consegui gravar as regionais."));
  const { error: erroSobra } = await supabase
    .from("base_regionais")
    .delete()
    .eq("base_id", base)
    .not("regional_id", "in", `(${regionais.join(",")})`);
  if (erroSobra) return falha(mensagemDoBanco(erroSobra, "Não consegui tirar as regionais desmarcadas."));

  revalidatePath(LISTA);
  redirect(LISTA);
}

/** O que impede excluir a base (usuários ou negociações ligados a ela). */
export async function usoDaBase(id: string) {
  const { supabase } = await exigirAdmin();
  const [{ count: usuarios }, { count: negociacoes }] = await Promise.all([
    supabase.from("perfis").select("id", { count: "exact", head: true }).eq("base_id", id),
    supabase.from("negociacoes").select("id", { count: "exact", head: true }).eq("base_id", id),
  ]);
  const partes = [
    usuarios ? `${usuarios} ${usuarios === 1 ? "usuário" : "usuários"}` : null,
    negociacoes ? `${negociacoes} ${negociacoes === 1 ? "negociação" : "negociações"}` : null,
  ].filter(Boolean);
  return partes.length ? `Não dá para excluir: a base tem ${partes.join(" e ")}.` : null;
}

export async function excluirBase(id: string): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const impedimento = await usoDaBase(id);
  if (impedimento) return { ok: false, erro: impedimento };
  const { error } = await supabase.from("bases").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui excluir a base.") };
  revalidatePath(LISTA);
  redirect(LISTA);
}
