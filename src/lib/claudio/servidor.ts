import "server-only";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Perfil } from "@/lib/auth/sessao";
import { gravarCotacao, hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { carregarConfiguracao, carregarListasDaMarca } from "@/lib/dados/carregar-dados";
import { sortearCliente, sortearCotacao, umDe } from "./sorteio";

// Claudio é um vendedor automático: uma vez por dia cria uma negociação e uma
// cotação de verdade, para o Supabase (plano grátis) não pausar por falta de uso.
// Quem chama é a Vercel (vercel.json → /api/claudio). Para desligar, basta
// desativar o usuário Claudio em Configuração → Usuários.

const EMAIL = "claudio@aegis.test";
const BASE = "equipe-interna";
const MARCAS_TENTADAS = 10;

type PerfilDoClaudio = Pick<Perfil, "id" | "nome" | "whatsapp" | "base_id" | "ativo">;

export type ResultadoDoClaudio = { criada: true; numero: number } | { criada: false; motivo: string };

/** Busca o Claudio; na primeira vez, cria. A senha é aleatória e ninguém a conhece. */
async function obterClaudio(admin: SupabaseClient): Promise<PerfilDoClaudio> {
  const { data: existente, error: erroBusca } = await admin
    .from("perfis")
    .select("id, nome, whatsapp, base_id, ativo")
    .eq("email", EMAIL)
    .maybeSingle<PerfilDoClaudio>();
  if (erroBusca) throw new Error(`Erro ao buscar o Claudio: ${erroBusca.message}`);
  if (existente) return existente;

  const { data, error } = await admin.auth.admin.createUser({
    email: EMAIL,
    password: randomUUID(),
    email_confirm: true,
    user_metadata: { nome: "Claudio" },
  });
  if (error || !data.user) throw new Error(`Erro ao criar o Claudio: ${error?.message}`);

  const perfil = { id: data.user.id, nome: "Claudio", whatsapp: "11999990003", base_id: BASE, ativo: true };
  const { error: erroPerfil } = await admin.from("perfis").insert({ ...perfil, email: EMAIL, papel: "vendedor" });
  if (erroPerfil) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw new Error(`Erro no perfil do Claudio: ${erroPerfil.message}`);
  }
  return perfil;
}

/** Sorteia uma marca por vez: as listas têm 16 mil modelos, não dá para ler tudo. */
async function sortearDoBanco(admin: SupabaseClient, baseId: string) {
  const [configuracao, marcas] = await Promise.all([
    carregarConfiguracao(admin),
    admin.from("lista_marcas").select("marca"),
  ]);
  if (marcas.error) throw new Error(`Erro ao ler as marcas: ${marcas.error.message}`);
  const nomes = [...new Set(marcas.data.map((m) => m.marca as string))];

  for (let i = 0; i < MARCAS_TENTADAS; i++) {
    const marca = umDe(nomes, Math.random);
    if (!marca) break;
    const listas = await carregarListasDaMarca(admin, marca);
    const sorteada = sortearCotacao({ ...configuracao, listas_de_veiculos: listas }, baseId, hojeEmSaoPaulo());
    if (sorteada) return sorteada;
  }
  throw new Error("Nenhum veículo sorteado pôde ser cotado. Confira as tabelas de preço.");
}

/** A cotação do dia. Se a de hoje já existe, não cria outra. */
export async function rodarClaudio(admin: SupabaseClient): Promise<ResultadoDoClaudio> {
  const claudio = await obterClaudio(admin);
  if (!claudio.ativo) return { criada: false, motivo: "O usuário Claudio está desativado." };

  const { count, error: erroContagem } = await admin
    .from("cotacoes")
    .select("id", { count: "exact", head: true })
    .eq("criada_por", claudio.id)
    .gte("criada_em", `${hojeEmSaoPaulo()}T00:00:00-03:00`);
  if (erroContagem) throw new Error(`Erro ao conferir a cotação de hoje: ${erroContagem.message}`);
  if (count) return { criada: false, motivo: "O Claudio já cotou hoje." };

  const { entrada, resultado } = await sortearDoBanco(admin, claudio.base_id ?? BASE);
  const cliente = sortearCliente(Math.random);
  const { data: negociacao, error: erroNegociacao } = await admin
    .from("negociacoes")
    .insert({
      cliente_nome: cliente.nome,
      cliente_celular: cliente.celular,
      veiculo_tipo: entrada.tipo,
      veiculo_marca: entrada.marca,
      veiculo_modelo: entrada.modelo,
      veiculo_ano_modelo: entrada.ano_modelo,
      veiculo_valor_fipe_centavos: entrada.valor_fipe_centavos,
      veiculo_uf: entrada.uf,
      base_id: entrada.base,
      vendedor_id: claudio.id,
      etapa: "cotacao",
    })
    .select("id")
    .single();
  if (erroNegociacao) throw new Error(`Erro ao criar a negociação: ${erroNegociacao.message}`);

  const { data, error } = await gravarCotacao(admin, negociacao.id, claudio, entrada, resultado);
  if (error) {
    // Sem a cotação, a negociação ficaria solta no funil.
    await admin.from("negociacoes").delete().eq("id", negociacao.id);
    throw new Error(`Erro ao gravar a cotação: ${error.message}`);
  }
  return { criada: true, numero: data.numero };
}
