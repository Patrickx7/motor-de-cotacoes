"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarId, primeiroIdLivre } from "@/lib/configuracao";
import type { EstadoDoFormulario, ResultadoDaAcao } from "../estado";
import { estadoComErros, falha, mensagemDoBanco, texto } from "../servidor";

const esquema = z.object({
  nome: z.string().trim().min(3, "Escreva o nome do serviço.").max(200, "Use até 200 caracteres."),
  tipo: z.enum(["assistencia", "beneficio"], { error: "Escolha o tipo." }),
});

const LISTA = "/configuracao/servicos";

export async function salvarServico(
  id: string | null,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = esquema.safeParse({ nome: texto(dados, "nome"), tipo: texto(dados, "tipo") });
  if (!lido.success) return estadoComErros(lido.error);
  const { nome, tipo } = lido.data;

  if (!id) {
    const sugerido = criarId(nome);
    if (!sugerido) return falha("Confira os campos marcados.", { nome: "Use letras ou números no nome." });
    const { data: existentes } = await supabase.from("servicos").select("id");
    const novo = primeiroIdLivre(sugerido, (existentes ?? []).map((s) => s.id));
    const { error } = await supabase.from("servicos").insert({ id: novo, nome, tipo });
    if (error) return falha(mensagemDoBanco(error, "Não consegui criar o serviço."));
  } else {
    const { data, error } = await supabase.from("servicos").update({ nome, tipo }).eq("id", id).select("id");
    if (error || !data?.length) return falha(mensagemDoBanco(error, "Não consegui salvar o serviço."));
  }

  revalidatePath(LISTA);
  redirect(LISTA);
}

export async function excluirServico(id: string): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { count } = await supabase
    .from("plano_servicos")
    .select("servico_id", { count: "exact", head: true })
    .eq("servico_id", id);
  if (count) return { ok: false, erro: "O serviço está em planos: tire dos planos antes." };
  const { error } = await supabase.from("servicos").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui excluir o serviço.") };
  revalidatePath(LISTA);
  redirect(LISTA);
}
