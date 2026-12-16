"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarId, primeiroIdLivre } from "@/lib/configuracao";
import { lerReaisEmCentavos } from "@/lib/formatos";
import type { EstadoDoFormulario, ResultadoDaAcao } from "../estado";
import { estadoComErros, falha, lista, mensagemDoBanco, texto } from "../servidor";

const esquema = z.object({
  nome: z.string().trim().min(3, "Escreva o nome do adicional.").max(120, "Use até 120 caracteres."),
  preco: z
    .string()
    .transform((t) => lerReaisEmCentavos(t))
    .refine((c): c is number => c !== null, "Escreva o preço em reais, como 49,90 (pode ser 0)."),
  conflita_com: z.array(z.string()),
});

const LISTA = "/configuracao/adicionais";

export async function salvarAdicional(
  id: string | null,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = esquema.safeParse({
    nome: texto(dados, "nome"),
    preco: texto(dados, "preco"),
    conflita_com: lista(dados, "conflita_com"),
  });
  if (!lido.success) return estadoComErros(lido.error);
  const { nome, preco, conflita_com } = lido.data;

  const { data: todos } = await supabase.from("adicionais").select("id, conflita_com");
  let adicional = id;
  if (!adicional) {
    const sugerido = criarId(nome);
    if (!sugerido) return falha("Confira os campos marcados.", { nome: "Use letras ou números no nome." });
    adicional = primeiroIdLivre(sugerido, (todos ?? []).map((a) => a.id));
    const { error } = await supabase.from("adicionais").insert({ id: adicional, nome, preco_centavos: preco, conflita_com });
    if (error) return falha(mensagemDoBanco(error, "Não consegui criar o adicional."));
  } else {
    const { data, error } = await supabase
      .from("adicionais")
      .update({ nome, preco_centavos: preco, conflita_com: conflita_com.filter((c) => c !== adicional) })
      .eq("id", adicional)
      .select("id");
    if (error || !data?.length) return falha(mensagemDoBanco(error, "Não consegui salvar o adicional."));
  }

  // O conflito vale nos dois sentidos: espelha nos outros adicionais.
  for (const outro of todos ?? []) {
    if (outro.id === adicional) continue;
    const tem = outro.conflita_com.includes(adicional);
    const deve = conflita_com.includes(outro.id);
    if (tem === deve) continue;
    const novo = deve ? [...outro.conflita_com, adicional] : outro.conflita_com.filter((c: string) => c !== adicional);
    const { error } = await supabase.from("adicionais").update({ conflita_com: novo }).eq("id", outro.id);
    if (error) return falha("O adicional foi salvo, mas não consegui atualizar o conflito nos outros.");
  }

  revalidatePath(LISTA);
  redirect(LISTA);
}

export async function excluirAdicional(id: string): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { count } = await supabase
    .from("plano_adicionais")
    .select("adicional_id", { count: "exact", head: true })
    .eq("adicional_id", id);
  if (count) return { ok: false, erro: "O adicional está em planos: tire dos planos antes." };

  const { data: comConflito } = await supabase.from("adicionais").select("id, conflita_com").contains("conflita_com", [id]);
  for (const a of comConflito ?? []) {
    await supabase
      .from("adicionais")
      .update({ conflita_com: a.conflita_com.filter((c: string) => c !== id) })
      .eq("id", a.id);
  }
  const { error } = await supabase.from("adicionais").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui excluir o adicional.") };
  revalidatePath(LISTA);
  redirect(LISTA);
}
