"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { primeiroIdLivre } from "@/lib/configuracao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { lerReaisEmCentavos } from "@/lib/formatos";
import type { EstadoDoFormulario, ResultadoDaAcao } from "../estado";
import { estadoComErros, falha, mensagemDoBanco, texto } from "../servidor";
import { situacoesDasTabelas } from "./situacao";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Escolha a data.");

const esquemaDados = z
  .object({
    nome: z.string().trim().min(3, "Escreva o nome da tabela.").max(80, "Use até 80 caracteres."),
    vigente_de: data,
    vigente_ate: z.union([z.literal(""), data]),
    adesao: z
      .string()
      .transform((t) => lerReaisEmCentavos(t))
      .refine((c): c is number => c !== null, "Escreva a adesão em reais, como 249,99."),
    lista_de_veiculos: z.string().min(1, "Escolha a lista de veículos."),
  })
  .refine((v) => !v.vigente_ate || v.vigente_ate >= v.vigente_de, {
    path: ["vigente_ate"],
    message: "O fim não pode ser antes do início.",
  });

const LISTA = "/configuracao/tabelas";

function lerDados(dados: FormData) {
  return esquemaDados.safeParse({
    nome: texto(dados, "nome"),
    vigente_de: texto(dados, "vigente_de"),
    vigente_ate: texto(dados, "vigente_ate"),
    adesao: texto(dados, "adesao"),
    lista_de_veiculos: texto(dados, "lista_de_veiculos"),
  });
}

export async function criarTabela(_anterior: EstadoDoFormulario, dados: FormData): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = lerDados(dados);
  if (!lido.success) return estadoComErros(lido.error);
  const v = lido.data;
  const regional = texto(dados, "regional");
  const copiarDe = texto(dados, "copiar_de");
  if (!regional) return falha("Confira os campos marcados.", { regional: "Escolha a regional." });

  const { data: existentes } = await supabase.from("tabelas").select("id");
  const id = primeiroIdLivre(`${regional}-${v.vigente_de}`, (existentes ?? []).map((t) => t.id));
  const { error } = await supabase.from("tabelas").insert({
    id,
    regional_id: regional,
    nome: v.nome,
    vigente_de: v.vigente_de,
    vigente_ate: v.vigente_ate || null,
    adesao_padrao_centavos: v.adesao,
    lista_de_veiculos: v.lista_de_veiculos,
  });
  if (error) return falha(mensagemDoBanco(error, "Não consegui criar a tabela."));

  if (copiarDe) {
    const { error: erroCopia } = await supabase.rpc("copiar_faixas", { p_origem: copiarDe, p_destino: id });
    if (erroCopia) {
      await supabase.from("tabelas").delete().eq("id", id);
      return falha("Não consegui copiar as faixas. A tabela não foi criada.");
    }
  }

  revalidatePath(LISTA);
  redirect(`${LISTA}/${id}`);
}

export async function salvarTabela(
  id: string,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { supabase } = await exigirAdmin();
  const lido = lerDados(dados);
  if (!lido.success) return estadoComErros(lido.error);
  const v = lido.data;
  const { data: salva, error } = await supabase
    .from("tabelas")
    .update({
      nome: v.nome,
      vigente_de: v.vigente_de,
      vigente_ate: v.vigente_ate || null,
      adesao_padrao_centavos: v.adesao,
      lista_de_veiculos: v.lista_de_veiculos,
    })
    .eq("id", id)
    .select("id");
  if (error || !salva?.length) return falha(mensagemDoBanco(error, "Não consegui salvar a tabela."));
  revalidatePath(LISTA);
  revalidatePath(`${LISTA}/${id}`);
  return { ok: true, mensagem: "Tabela salva. Já vale na próxima cotação.", erros: {} };
}

const esquemaFaixa = z
  .object({
    fipe_de_centavos: z.number().int().min(0),
    fipe_ate_centavos: z.number().int().min(0),
    adesao_centavos: z.number().int().min(0).nullable(),
    participacao_tipo: z.enum(["fixa", "percentual"]),
    participacao_centavos: z.number().int().min(0).nullable(),
    participacao_bps: z.number().int().min(0).max(10_000, "A participação vai até 100%.").nullable(),
    cobra_rastreador: z.boolean(),
    mensalidades: z.array(z.object({ plano: z.string().min(1), centavos: z.number().int().min(0) })),
  })
  .refine((f) => f.fipe_ate_centavos >= f.fipe_de_centavos, "o FIPE até não pode ser menor que o FIPE de.")
  .refine(
    (f) => (f.participacao_tipo === "fixa" ? f.participacao_centavos !== null : f.participacao_bps !== null),
    "falta o valor da participação.",
  );

export type FaixaParaSalvar = z.input<typeof esquemaFaixa>;

/** Todas as faixas de uma categoria na tabela (gravadas de uma vez, no banco). */
export async function salvarFaixas(
  tabela: string,
  categoria: string,
  faixas: FaixaParaSalvar[],
): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const ordenadas = [...faixas].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
  for (const [i, f] of ordenadas.entries()) {
    const lido = esquemaFaixa.safeParse(f);
    if (!lido.success) return { ok: false, erro: `Faixa ${i + 1}: ${lido.error.issues[0]?.message ?? "confira os valores."}` };
    const anterior = ordenadas[i - 1];
    if (anterior && f.fipe_de_centavos <= anterior.fipe_ate_centavos) {
      return { ok: false, erro: `As faixas ${i} e ${i + 1} se sobrepõem: cada valor FIPE precisa cair numa faixa só.` };
    }
  }
  const { error } = await supabase.rpc("salvar_faixas", { p_tabela: tabela, p_categoria: categoria, p_faixas: ordenadas });
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui salvar as faixas. Nada foi alterado.") };
  revalidatePath(LISTA);
  revalidatePath(`${LISTA}/${tabela}`);
  return { ok: true };
}

export async function excluirTabela(id: string): Promise<ResultadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { data: todas } = await supabase.from("tabelas").select("id, regional_id, vigente_de, vigente_ate");
  if (situacoesDasTabelas(todas ?? [], hojeEmSaoPaulo()).get(id) === "vigente") {
    return { ok: false, erro: "Não dá para excluir a tabela vigente: a regional ficaria sem preço." };
  }
  const { error } = await supabase.from("tabelas").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagemDoBanco(error, "Não consegui excluir a tabela.") };
  revalidatePath(LISTA);
  redirect(LISTA);
}
