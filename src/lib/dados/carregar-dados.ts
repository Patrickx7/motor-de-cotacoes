// Lê do Supabase tudo o que o motor precisa para cotar, no formato do
// dados.json. Das listas de veículos (16 mil modelos) só vem a marca cotada.
//
// Recebe o cliente já criado: no app é o do usuário logado (o RLS libera a
// leitura para quem está ativo); nos testes e scripts, o do servidor.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  normalizarNome,
  type DadosCotacao,
  type ListasDeVeiculos,
  type Participacao,
  type TipoVeiculo,
} from "@/lib/cotacao";

function falhar(onde: string, erro: { message: string } | null): never {
  throw new Error(`Erro ao ler ${onde}: ${erro?.message ?? "sem dados"}`);
}

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem;

/** Configuração completa, sem as listas de veículos. */
export async function carregarConfiguracao(
  supabase: SupabaseClient,
): Promise<Omit<DadosCotacao, "listas_de_veiculos">> {
  const [regionais, bases, categorias, servicos, adicionais, planos, tabelas] =
    await Promise.all([
      supabase.from("regionais").select("id, nome, regional_ufs(uf)"),
      supabase.from("bases").select("id, nome, publico, base_regionais(regional_id)"),
      supabase.from("categorias").select("id, nome, tipo_veiculo, desempate"),
      supabase.from("servicos").select("id, nome, tipo"),
      supabase.from("adicionais").select("id, nome, preco_centavos, conflita_com"),
      supabase
        .from("planos")
        .select(
          `id, nome, descricao, tipo_veiculo, ordem,
           plano_regionais(regional_id),
           plano_servicos(regional_id, servico_id, detalhe, ordem),
           plano_adicionais(regional_id, adicional_id, preco_centavos, ordem)`,
        ),
      supabase
        .from("tabelas")
        .select(
          `id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_de_veiculos,
           faixas(categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
             participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador,
             faixa_mensalidades(plano_id, mensalidade_centavos))`,
        ),
    ]);

  if (regionais.error || !regionais.data) falhar("regionais", regionais.error);
  if (bases.error || !bases.data) falhar("bases", bases.error);
  if (categorias.error || !categorias.data) falhar("categorias", categorias.error);
  if (servicos.error || !servicos.data) falhar("serviços", servicos.error);
  if (adicionais.error || !adicionais.data) falhar("adicionais", adicionais.error);
  if (planos.error || !planos.data) falhar("planos", planos.error);
  if (tabelas.error || !tabelas.data) falhar("tabelas", tabelas.error);

  return {
    regionais: regionais.data.map((r) => ({
      id: r.id,
      nome: r.nome,
      ufs: r.regional_ufs.map((u) => u.uf),
    })),
    bases: bases.data.map((b) => ({
      id: b.id,
      nome: b.nome,
      publico: b.publico,
      regionais: b.base_regionais.map((x) => x.regional_id),
    })),
    categorias: categorias.data.map((c) => ({
      ...c,
      tipo_veiculo: c.tipo_veiculo as TipoVeiculo,
    })),
    servicos: servicos.data,
    adicionais: adicionais.data,
    planos: planos.data.map((p) => {
      const composicao: DadosCotacao["planos"][number]["composicao"] = {};
      const regionaisDaComposicao = new Set([
        ...p.plano_servicos.map((s) => s.regional_id),
        ...p.plano_adicionais.map((a) => a.regional_id),
      ]);
      for (const regional of regionaisDaComposicao) {
        composicao[regional] = {
          servicos: p.plano_servicos
            .filter((s) => s.regional_id === regional)
            .sort(porOrdem)
            .map((s) => ({ servico: s.servico_id, detalhe: s.detalhe })),
          adicionais: p.plano_adicionais
            .filter((a) => a.regional_id === regional)
            .sort(porOrdem)
            .map((a) => ({ adicional: a.adicional_id, preco_centavos: a.preco_centavos })),
        };
      }
      return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao ?? undefined,
        tipo_veiculo: (p.tipo_veiculo ?? undefined) as TipoVeiculo | undefined,
        ordem: p.ordem,
        regionais: p.plano_regionais.map((r) => r.regional_id),
        composicao,
      };
    }),
    tabelas: tabelas.data.map((t) => ({
      id: t.id,
      regional: t.regional_id,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_de_veiculos,
      faixas: t.faixas.map((f) => ({
        categoria: f.categoria_id,
        fipe_de_centavos: Number(f.fipe_de_centavos),
        fipe_ate_centavos: Number(f.fipe_ate_centavos),
        adesao_centavos: f.adesao_centavos,
        participacao: (f.participacao_tipo === "fixa"
          ? { tipo: "fixa", centavos: f.participacao_centavos }
          : { tipo: "percentual", bps: f.participacao_bps }) as Participacao,
        cobra_rastreador: f.cobra_rastreador,
        mensalidades: Object.fromEntries(
          f.faixa_mensalidades.map((m) => [m.plano_id, m.mensalidade_centavos]),
        ),
      })),
    })),
  };
}

/** As entradas da marca em todas as listas de veículos (R6–R8). */
export async function carregarListasDaMarca(
  supabase: SupabaseClient,
  marca: string,
): Promise<ListasDeVeiculos> {
  const { data, error } = await supabase
    .from("lista_marcas")
    .select("lista_id, categoria_id, marca, ano_minimo, lista_modelos(tipo, nome)")
    .eq("marca_normalizada", normalizarNome(marca));
  if (error || !data) falhar("listas de veículos", error);

  const listas: ListasDeVeiculos = {};
  for (const m of data) {
    const lista = (listas[m.lista_id] ??= {});
    (lista[m.categoria_id] ??= []).push({
      marca: m.marca,
      ano_minimo: m.ano_minimo,
      versoes: m.lista_modelos.filter((x) => x.tipo === "versao").map((x) => x.nome),
      familias: m.lista_modelos.filter((x) => x.tipo === "familia").map((x) => x.nome),
    });
  }
  return listas;
}

/** Tudo o que o motor precisa para cotar um veículo dessa marca. */
export async function carregarDadosParaCotar(
  supabase: SupabaseClient,
  marca: string,
): Promise<DadosCotacao> {
  const [configuracao, listas] = await Promise.all([
    carregarConfiguracao(supabase),
    carregarListasDaMarca(supabase, marca),
  ]);
  return { ...configuracao, listas_de_veiculos: listas };
}
