// O sorteio da cotação do Claudio: escolhe regional, veículo, valor e plano
// ao acaso, dentro do que as tabelas cobrem, e confere no motor. Função pura.

import {
  cotar,
  CUPONS_VALIDOS,
  escolherTabela,
  type DadosCotacao,
  type EntradaCotacao,
  type ResultadoOk,
} from "@/lib/cotacao";

const TENTATIVAS = 50;
const NOMES = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fábio", "Helena", "Igor", "Júlia", "Marcos", "Paula", "Rafael"];
const SOBRENOMES = ["Almeida", "Barros", "Cardoso", "Dias", "Esteves", "Freitas", "Lopes", "Moraes", "Nunes", "Pires", "Rocha", "Teixeira"];

/** Devolve um número em [0, 1), como o Math.random (os testes passam um fixo). */
export type Sorteador = () => number;

export function umDe<T>(lista: readonly T[], sortear: Sorteador): T | undefined {
  return lista[Math.floor(sortear() * lista.length)];
}

/** Nome inventado e celular fictício, no mesmo padrão dos usuários de teste. */
export function sortearCliente(sortear: Sorteador) {
  return {
    nome: `${umDe(NOMES, sortear)} ${umDe(SOBRENOMES, sortear)}`,
    celular: `11999990${String(Math.floor(sortear() * 1000)).padStart(3, "0")}`,
  };
}

function sortearEntrada(dados: DadosCotacao, baseId: string, hoje: string, sortear: Sorteador): EntradaCotacao | null {
  const base = dados.bases.find((b) => b.id === baseId);
  const regionalId = umDe(base?.regionais ?? [], sortear);
  const uf = umDe(dados.regionais.find((r) => r.id === regionalId)?.ufs ?? [], sortear);
  const tabela = regionalId ? escolherTabela(dados.tabelas, regionalId, hoje) : null;
  if (!uf || !tabela) return null;

  // Só entram marcas com modelos na lista e categorias com faixa de preço.
  const opcoes = Object.entries(dados.listas_de_veiculos[tabela.lista_de_veiculos] ?? {}).flatMap(([id, marcas]) => {
    const categoria = dados.categorias.find((c) => c.id === id);
    const faixas = tabela.faixas.filter((f) => f.categoria === id);
    if (!categoria || faixas.length === 0) return [];
    return marcas.filter((m) => m.versoes.length > 0).map((marca) => ({ categoria, faixas, marca }));
  });
  const opcao = umDe(opcoes, sortear);
  const modelo = umDe(opcao?.marca.versoes ?? [], sortear);
  const faixa = umDe(opcao?.faixas ?? [], sortear);
  if (!opcao || !modelo || !faixa) return null;

  const anoAtual = Number(hoje.slice(0, 4));
  const anoMinimo = Math.min(anoAtual, Math.max(opcao.marca.ano_minimo ?? 0, anoAtual - 10));
  // Valor FIPE em reais cheios, sem passar do fim da faixa.
  const largura = faixa.fipe_ate_centavos - faixa.fipe_de_centavos;
  const valor = Math.ceil((faixa.fipe_de_centavos + sortear() * largura) / 100) * 100;

  return {
    data: hoje,
    base: baseId,
    uf,
    tipo: opcao.categoria.tipo_veiculo,
    marca: opcao.marca.marca,
    modelo,
    ano_modelo: anoMinimo + Math.floor(sortear() * (anoAtual - anoMinimo + 1)),
    valor_fipe_centavos: Math.max(100, Math.min(valor, faixa.fipe_ate_centavos)),
    plano: null,
    adicionais: {},
    adesoes: {},
    cupom_pct: umDe([null, ...CUPONS_VALIDOS], sortear) ?? null,
  };
}

/** Sorteia até o motor aceitar. Null se, com esses dados, nada for cotável. */
export function sortearCotacao(
  dados: DadosCotacao,
  baseId: string,
  hoje: string,
  sortear: Sorteador = Math.random,
): { entrada: EntradaCotacao; resultado: ResultadoOk } | null {
  for (let i = 0; i < TENTATIVAS; i++) {
    const semPlano = sortearEntrada(dados, baseId, hoje, sortear);
    if (!semPlano) continue;
    const previa = cotar(semPlano, dados);
    if (previa.status !== "ok") continue;

    const entrada = { ...semPlano, plano: umDe(previa.planos, sortear)?.plano ?? null };
    const resultado = cotar(entrada, dados);
    if (resultado.status === "ok" && resultado.plano_escolhido) return { entrada, resultado };
  }
  return null;
}
