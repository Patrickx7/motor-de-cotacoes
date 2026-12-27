// Motor de cotações: recebe a entrada e os dados (tabelas, planos, listas)
// e devolve erro, fora da tabela ou ok. Segue as regras R1–R25 do
// docs/regras-do-calculo.md; a gravação (R26) fica com quem chama.
//
// É uma função pura: não acessa banco nem rede, então o mesmo código roda
// nos testes (com o dados.json) e no servidor (com os dados do Supabase).

import type {
  AdicionalDoPlano,
  Categoria,
  CodigoErro,
  DadosCotacao,
  EntradaCotacao,
  Faixa,
  MarcaNaLista,
  MotivoForaDaTabela,
  Plano,
  PlanoCotado,
  Regional,
  ResultadoCotacao,
  ResultadoErro,
  ResultadoForaDaTabela,
  ServicoDoPlano,
  Tabela,
} from "./tipos";
import {
  dataValida,
  dividirArredondando,
  inteiroNaoNegativo,
  normalizarNome,
  somarDias,
} from "./utilitarios";

export const CUPONS_VALIDOS = [5, 10, 15] as const;
export const DIAS_DE_VALIDADE = 7;
const TIPOS_VALIDOS = ["carro", "moto", "caminhao"] as const;

export const MENSAGENS_ERRO: Record<CodigoErro, string> = {
  entrada_invalida: "Dados da cotação inválidos",
  base_inexistente: "Base não encontrada",
  uf_sem_regional: "Esse estado não pertence a nenhuma regional",
  uf_obrigatoria: "Escolha o estado de circulação",
  regional_fora_da_base: "Sua base não atende a regional desse estado",
  sem_tabela_vigente: "Não há tabela de preços vigente nessa data para a regional",
  sem_plano_na_faixa: "Nenhum plano tem preço nessa faixa",
  plano_indisponivel: "O plano escolhido não está disponível para esse veículo",
  adicionais_conflitantes: "Esses adicionais não podem ser marcados juntos no mesmo plano",
};

export const MENSAGENS_FORA_DA_TABELA: Record<MotivoForaDaTabela, string> = {
  nao_coberto: "Sem plano disponível para esse veículo",
  ano_nao_coberto: "Ano do veículo não coberto",
  sem_faixa: "Não há faixa de preço para a categoria desse veículo",
  acima_do_teto: "Valor FIPE acima do teto da tabela",
};

function erro(codigo: CodigoErro, detalhe?: string): ResultadoErro {
  const mensagem = detalhe
    ? `${MENSAGENS_ERRO[codigo]}: ${detalhe}`
    : MENSAGENS_ERRO[codigo];
  return { status: "erro", codigo, mensagem };
}

function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// ---------------------------------------------------------------------------
// Validação da entrada
// ---------------------------------------------------------------------------

function textoPreenchido(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim() !== "";
}

function validarEntrada(e: EntradaCotacao): ResultadoErro | null {
  if (!e || typeof e !== "object") return erro("entrada_invalida");
  if (!dataValida(e.data)) return erro("entrada_invalida", "data deve ser AAAA-MM-DD");
  if (!textoPreenchido(e.base)) return erro("entrada_invalida", "base é obrigatória");
  if (e.uf != null && typeof e.uf !== "string") return erro("entrada_invalida", "uf");
  if (!TIPOS_VALIDOS.includes(e.tipo)) {
    return erro("entrada_invalida", "tipo deve ser carro, moto ou caminhao");
  }
  if (!textoPreenchido(e.marca)) return erro("entrada_invalida", "marca é obrigatória");
  if (!textoPreenchido(e.modelo)) return erro("entrada_invalida", "modelo é obrigatório");
  if (e.ano_modelo != null && !(Number.isInteger(e.ano_modelo) && e.ano_modelo > 0)) {
    return erro("entrada_invalida", "ano_modelo");
  }
  if (!inteiroNaoNegativo(e.valor_fipe_centavos)) {
    return erro("entrada_invalida", "valor FIPE deve ser inteiro, em centavos");
  }
  if (e.plano != null && typeof e.plano !== "string") return erro("entrada_invalida", "plano");
  // R22: cupom só de 5, 10 ou 15%.
  if (e.cupom_pct != null && !CUPONS_VALIDOS.includes(e.cupom_pct as 5 | 10 | 15)) {
    return erro("entrada_invalida", "cupom deve ser 5, 10 ou 15%");
  }
  if (e.adicionais != null) {
    if (typeof e.adicionais !== "object" || Array.isArray(e.adicionais)) {
      return erro("entrada_invalida", "adicionais");
    }
    for (const lista of Object.values(e.adicionais)) {
      if (!Array.isArray(lista) || !lista.every((a) => typeof a === "string")) {
        return erro("entrada_invalida", "adicionais");
      }
    }
  }
  // R23: adesão combinada, de zero pra cima.
  if (e.adesoes != null) {
    if (typeof e.adesoes !== "object" || Array.isArray(e.adesoes)) {
      return erro("entrada_invalida", "adesoes");
    }
    for (const valor of Object.values(e.adesoes)) {
      if (!inteiroNaoNegativo(valor)) {
        return erro("entrada_invalida", "adesão combinada deve ser inteira, de zero pra cima");
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// R1–R3: regional
// ---------------------------------------------------------------------------

function escolherRegional(
  e: EntradaCotacao,
  dados: DadosCotacao,
): Regional | ResultadoErro {
  // R3: base que não existe.
  const base = dados.bases.find((b) => b.id === e.base);
  if (!base) return erro("base_inexistente");

  let regional: Regional | undefined;
  const uf = (e.uf ?? "").trim().toUpperCase();

  if (uf) {
    // R1: a regional sai do estado de circulação; maiúscula ou minúscula tanto faz.
    regional = dados.regionais.find((r) =>
      r.ufs.some((u) => u.toUpperCase() === uf),
    );
    if (!regional) return erro("uf_sem_regional");
  } else {
    // R2: sem estado, só se a base trabalha com uma regional só.
    if (base.regionais.length > 1) return erro("uf_obrigatoria");
    if (base.regionais.length === 0) return erro("regional_fora_da_base");
    regional = dados.regionais.find((r) => r.id === base.regionais[0]);
    if (!regional) return erro("regional_fora_da_base");
  }

  // R3: a base precisa ter a regional habilitada.
  if (!base.regionais.includes(regional.id)) return erro("regional_fora_da_base");
  return regional;
}

// ---------------------------------------------------------------------------
// R4: tabela vigente
// ---------------------------------------------------------------------------

export function escolherTabela(
  tabelas: Tabela[],
  regionalId: string,
  data: string,
): Tabela | null {
  const vigentes = tabelas.filter(
    (t) =>
      t.regional === regionalId &&
      t.vigente_de <= data &&
      (t.vigente_ate == null || t.vigente_ate === "" || data <= t.vigente_ate),
  );
  if (vigentes.length === 0) return null;
  // Mais de uma servindo: vale a de vigente_de mais recente.
  return vigentes.reduce((a, b) => (b.vigente_de > a.vigente_de ? b : a));
}

// ---------------------------------------------------------------------------
// R5–R8: categoria pela lista de veículos
// ---------------------------------------------------------------------------

interface Enquadramento {
  categoria: Categoria;
  marca: MarcaNaLista;
}

interface Candidato extends Enquadramento {
  porVersao: boolean;
  tamanhoFamilia: number;
}

function enquadrarCategoria(
  e: EntradaCotacao,
  tabela: Tabela,
  dados: DadosCotacao,
): Enquadramento | { caminhao: Categoria } | null {
  // R5: caminhão vai direto para a categoria caminhão, sem consultar lista.
  if (e.tipo === "caminhao") {
    const cat = dados.categorias.find((c) => c.tipo_veiculo === "caminhao");
    return cat ? { caminhao: cat } : null;
  }

  // R5: as categorias possíveis para o tipo (carro → carro, importado,
  // caminhonete_especial, van; moto → moto).
  const possiveis = dados.categorias.filter((c) => c.tipo_veiculo === e.tipo);
  // R6: vale a lista da tabela escolhida na R4.
  const lista = dados.listas_de_veiculos[tabela.lista_de_veiculos] ?? {};
  // R7: compara tudo normalizado.
  const marca = normalizarNome(e.marca);
  const modelo = normalizarNome(e.modelo);

  const candidatos: Candidato[] = [];
  for (const categoria of possiveis) {
    // R8: só na marca do veículo.
    const marcas = (lista[categoria.id] ?? []).filter(
      (m) => normalizarNome(m.marca) === marca,
    );
    for (const m of marcas) {
      if (m.versoes.some((v) => normalizarNome(v) === modelo)) {
        candidatos.push({ categoria, marca: m, porVersao: true, tamanhoFamilia: 0 });
        continue;
      }
      let maior = 0;
      for (const f of m.familias) {
        const familia = normalizarNome(f);
        if (familia && modelo.startsWith(familia) && familia.length > maior) {
          maior = familia.length;
        }
      }
      if (maior > 0) {
        candidatos.push({ categoria, marca: m, porVersao: false, tamanhoFamilia: maior });
      }
    }
  }
  if (candidatos.length === 0) return null;

  // R8: 1) versão vence família; 2) família mais longa; 3) menor desempate.
  candidatos.sort(
    (a, b) =>
      Number(b.porVersao) - Number(a.porVersao) ||
      b.tamanhoFamilia - a.tamanhoFamilia ||
      a.categoria.desempate - b.categoria.desempate,
  );
  const { categoria, marca: marcaNaLista } = candidatos[0];
  return { categoria, marca: marcaNaLista };
}

// ---------------------------------------------------------------------------
// Montagem dos planos (R12, R18–R24)
// ---------------------------------------------------------------------------

function textoDoServico(nome: string, detalhe: string | null): string {
  return detalhe ? `${nome} — ${detalhe}` : nome;
}

function montarPlano(
  plano: Plano,
  regionalId: string,
  faixa: Faixa,
  e: EntradaCotacao,
  dados: DadosCotacao,
  adesaoTabela: number,
): PlanoCotado | ResultadoErro {
  const composicao = plano.composicao[regionalId] ?? { servicos: [], adicionais: [] };

  // R18: serviços da composição do plano naquela regional, na ordem da lista.
  const servicos: ServicoDoPlano[] = composicao.servicos.map((item) => {
    const nome = dados.servicos.find((s) => s.id === item.servico)?.nome ?? item.servico;
    const detalhe = item.detalhe ? item.detalhe : null;
    return { id: item.servico, nome, detalhe, texto: textoDoServico(nome, detalhe) };
  });

  // R19: só os adicionais da composição, com o preço que está ali;
  // marcar um que não existe é ignorado.
  const pedidos = new Set(e.adicionais?.[plano.id] ?? []);
  const oferecidos: AdicionalDoPlano[] = composicao.adicionais.map((item) => ({
    id: item.adicional,
    nome: dados.adicionais.find((a) => a.id === item.adicional)?.nome ?? item.adicional,
    preco_centavos: item.preco_centavos,
    marcado: pedidos.has(item.adicional),
  }));
  const marcados = oferecidos.filter((a) => a.marcado);

  // R21: adicionais que se excluem não vão juntos no mesmo plano.
  for (let i = 0; i < marcados.length; i++) {
    for (let j = i + 1; j < marcados.length; j++) {
      const a = dados.adicionais.find((x) => x.id === marcados[i].id);
      const b = dados.adicionais.find((x) => x.id === marcados[j].id);
      if (
        a?.conflita_com.includes(marcados[j].id) ||
        b?.conflita_com.includes(marcados[i].id)
      ) {
        return erro(
          "adicionais_conflitantes",
          `${marcados[i].nome} e ${marcados[j].nome} (${plano.nome})`,
        );
      }
    }
  }

  // R20: adicional soma na mensalidade final; a original não muda.
  const original = faixa.mensalidades[plano.id];
  const adicionaisCentavos = marcados.reduce((s, a) => s + a.preco_centavos, 0);
  const cupom = e.cupom_pct ?? null;
  // R22/R24: final = (tabela + adicionais) × (100 − cupom) ÷ 100, meio centavo pra cima.
  const final = cupom
    ? dividirArredondando((original + adicionaisCentavos) * (100 - cupom), 100)
    : original + adicionaisCentavos;

  // R23: adesão combinada por plano; a de tabela fica como original.
  const combinada = e.adesoes?.[plano.id];
  const adesaoFinal = combinada ?? adesaoTabela;

  return {
    plano: plano.id,
    nome: plano.nome,
    descricao: plano.descricao ?? null,
    selecionado: e.plano === plano.id,
    servicos,
    qtd_servicos: servicos.length,
    adicionais_oferecidos: oferecidos,
    adicionais_marcados: marcados.map((a) => a.id),
    mensalidade_original_centavos: original,
    adicionais_centavos: adicionaisCentavos,
    cupom_pct: cupom,
    mensalidade_final_centavos: final,
    adesao_original_centavos: adesaoTabela,
    adesao_final_centavos: adesaoFinal,
  };
}

// ---------------------------------------------------------------------------
// Cotação
// ---------------------------------------------------------------------------

export function cotar(e: EntradaCotacao, dados: DadosCotacao): ResultadoCotacao {
  const invalida = validarEntrada(e);
  if (invalida) return invalida;

  const regional = escolherRegional(e, dados);
  if ("status" in regional) return regional;

  const tabela = escolherTabela(dados.tabelas, regional.id, e.data);
  if (!tabela) return erro("sem_tabela_vigente");

  const fora = (
    motivo: MotivoForaDaTabela,
    categoria: Categoria | null,
    extra: { teto_centavos?: number; cobre_desde?: number } = {},
  ): ResultadoForaDaTabela => {
    let mensagem = MENSAGENS_FORA_DA_TABELA[motivo];
    if (extra.teto_centavos != null) mensagem += ` (teto: ${formatarReais(extra.teto_centavos)})`;
    if (extra.cobre_desde != null) mensagem += ` (cobre a partir de ${extra.cobre_desde})`;
    return {
      status: "fora_da_tabela",
      regional: regional.id,
      regional_nome: regional.nome,
      tabela: tabela.id,
      tabela_nome: tabela.nome,
      categoria: categoria?.id ?? null,
      categoria_nome: categoria?.nome ?? null,
      motivo,
      mensagem,
      teto_centavos: extra.teto_centavos ?? null,
      cobre_desde: extra.cobre_desde ?? null,
    };
  };

  // R5–R8: categoria.
  const enquadramento = enquadrarCategoria(e, tabela, dados);
  if (!enquadramento) return fora("nao_coberto", null);

  let categoria: Categoria;
  if ("caminhao" in enquadramento) {
    categoria = enquadramento.caminhao;
  } else {
    categoria = enquadramento.categoria;
    // R9: ano mínimo da marca na categoria; sem ano informado, não confere.
    const minimo = enquadramento.marca.ano_minimo;
    if (minimo != null && e.ano_modelo != null && e.ano_modelo < minimo) {
      return fora("ano_nao_coberto", categoria, { cobre_desde: minimo });
    }
  }

  // R10: faixas da categoria na tabela.
  const faixas = tabela.faixas.filter((f) => f.categoria === categoria.id);
  if (faixas.length === 0) return fora("sem_faixa", categoria);

  // R11: o teto é o maior fipe_ate da categoria; acima dele não cota.
  const teto = Math.max(...faixas.map((f) => f.fipe_ate_centavos));
  if (e.valor_fipe_centavos > teto) {
    return fora("acima_do_teto", categoria, { teto_centavos: teto });
  }

  // R10: as duas pontas são da faixa.
  const faixa = faixas.find(
    (f) =>
      f.fipe_de_centavos <= e.valor_fipe_centavos &&
      e.valor_fipe_centavos <= f.fipe_ate_centavos,
  );
  if (!faixa) return fora("sem_faixa", categoria);

  // R12: planos com mensalidade na faixa e que atendem a regional, na ordem.
  const planos = dados.planos
    .filter(
      (p) =>
        Number.isInteger(faixa.mensalidades[p.id]) &&
        p.regionais.includes(regional.id),
    )
    .sort((a, b) => a.ordem - b.ordem);

  // R13.
  if (planos.length === 0) return erro("sem_plano_na_faixa");
  const escolhido = e.plano ?? null;
  if (escolhido && !planos.some((p) => p.id === escolhido)) {
    return erro("plano_indisponivel");
  }

  // R14: adesão de tabela, igual para todos os planos.
  const adesaoTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  // R15/R17: participação, igual em todos os planos.
  const participacao =
    faixa.participacao.tipo === "fixa"
      ? { tipo: "fixa" as const, bps: null, valor_centavos: faixa.participacao.centavos }
      : {
          tipo: "percentual" as const,
          bps: faixa.participacao.bps,
          valor_centavos: dividirArredondando(
            e.valor_fipe_centavos * faixa.participacao.bps,
            10_000,
          ),
        };

  const cotados: PlanoCotado[] = [];
  for (const plano of planos) {
    const cotado = montarPlano(plano, regional.id, faixa, e, dados, adesaoTabela);
    if ("status" in cotado) return cotado;
    cotados.push(cotado);
  }

  // R23: a adesão da cotação é a do plano escolhido; sem plano, a de tabela.
  const adesaoFinal =
    cotados.find((p) => p.selecionado)?.adesao_final_centavos ?? adesaoTabela;

  return {
    status: "ok",
    regional: regional.id,
    regional_nome: regional.nome,
    tabela: tabela.id,
    tabela_nome: tabela.nome,
    categoria: categoria.id,
    categoria_nome: categoria.nome,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao,
    // R16: só informa se a faixa exige rastreador; não tem preço.
    cobra_rastreador: faixa.cobra_rastreador,
    cupom_pct: e.cupom_pct ?? null,
    plano_escolhido: escolhido,
    adesao_original_centavos: adesaoTabela,
    adesao_final_centavos: adesaoFinal,
    planos: cotados,
    // R25: válida até a data da cotação + 7 dias.
    valida_ate: somarDias(e.data, DIAS_DE_VALIDADE),
  };
}
