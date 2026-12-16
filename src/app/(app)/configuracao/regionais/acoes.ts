"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarId, primeiroIdLivre, UFS } from "@/lib/configuracao";
import type { EstadoDoFormulario, ResultadoDaAcao } from "../estado";
import { estadoComErros, falha, lista, mensagemDoBanco, texto } from "../servidor";

const esquema = z.object({
  nome: z.string().trim().min(2, "Escreva o nome da regional."),
  ufs: z.array(z.enum(UFS)).min(1, "Marque pelo menos um estado."),
});

const LISTA = "/configuracao/regionais";

/** Cria (id null) ou altera uma regional e os estados dela. */
export async function salvarRegional(
  id: string | null,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = esquema.safeParse({ nome: texto(dados, "nome"), ufs: lista(dados, "ufs") });
  if (!lido.success) return estadoComErros(lido.error);
  const { nome, ufs } = lido.data;

  let regional = id;
  if (!regional) {
    const base = criarId(nome);
    if (!base) return falha("Confira os campos marcados.", { nome: "Use letras ou números no nome." });
    const { data: existentes } = await supabase.from("regionais").select("id");
    regional = primeiroIdLivre(base, (existentes ?? []).map((r) => r.id));
    const { error } = await supabase.from("regionais").insert({ id: regional, nome });
    if (error) return falha(mensagemDoBanco(error, "Não consegui criar a regional."));
  } else {
    const { data, error } = await supabase.from("regionais").update({ nome }).eq("id", regional).select("id");
    if (error || !data?.length) return falha(mensagemDoBanco(error, "Não consegui salvar a regional."));
  }

  // Cada estado pertence a uma regional só (R1): marcar aqui tira da outra.
  const { error: erroUfs } = await supabase
    .from("regional_ufs")
    .upsert(ufs.map((uf) => ({ uf, regional_id: regional })), { onConflict: "uf" });
  if (erroUfs) return falha(mensagemDoBanco(erroUfs, "A regional foi salva, mas não consegui gravar os estados."));
  const { error: erroSobra } = await supabase
    .from("regional_ufs")
    .delete()
    .eq("regional_id", regional)
    .not("uf", "in", `(${ufs.join(",")})`);
  if (erroSobra) return falha(mensagemDoBanco(erroSobra, "Não consegui tirar os estados desmarcados."));

  revalidatePath(LISTA);
  redirect(LISTA);
}

export async function excluirRegional(id: string): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { count } = await supabase.from("tabelas").select("id", { count: "exact", head: true }).eq("regional_id", id);
  if (count) return { ok: false, erro: "A regional tem tabelas de preço: exclua as tabelas antes." };
  const { error } = await supabase.from("regionais").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui excluir a regional.") };
  revalidatePath(LISTA);
  redirect(LISTA);
}
