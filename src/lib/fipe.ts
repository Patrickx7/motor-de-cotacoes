// Consulta da tabela FIPE pela API pública (fipe.parallelum.com.br/api/v2).
// Roda no navegador do vendedor: a API libera CORS e conta o limite por IP,
// então cada vendedor gasta a própria cota. As respostas ficam guardadas na
// sessão do navegador para não repetir pedidos.

import { lerReaisEmCentavos } from "./formatos";

export type TipoVeiculo = "carro" | "moto" | "caminhao";

const BASE = "https://fipe.parallelum.com.br/api/v2";
const CAMINHO: Record<TipoVeiculo, string> = {
  carro: "cars",
  moto: "motorcycles",
  caminhao: "trucks",
};

export interface OpcaoFipe {
  code: string;
  name: string;
}

export interface VeiculoFipe {
  marca: string;
  modelo: string;
  anoModelo: number;
  valorCentavos: number;
  codigoFipe: string;
  mesReferencia: string;
}

export class ErroFipe extends Error {}

async function pedir<T>(caminho: string): Promise<T> {
  const chave = `fipe:${caminho}`;
  const guardado = sessionStorage.getItem(chave);
  if (guardado) return JSON.parse(guardado) as T;

  let resposta: Response;
  try {
    resposta = await fetch(`${BASE}${caminho}`);
  } catch {
    throw new ErroFipe("Não consegui falar com a FIPE. Confira a internet ou digite os dados à mão.");
  }
  if (resposta.status === 429) {
    throw new ErroFipe("A FIPE recusou por excesso de pedidos. Digite os dados à mão.");
  }
  if (!resposta.ok) {
    throw new ErroFipe("A FIPE não respondeu agora. Tente de novo ou digite os dados à mão.");
  }
  const dados = (await resposta.json()) as T;
  try {
    sessionStorage.setItem(chave, JSON.stringify(dados));
  } catch {
    // Sessão cheia: segue sem guardar.
  }
  return dados;
}

export function buscarMarcas(tipo: TipoVeiculo) {
  return pedir<OpcaoFipe[]>(`/${CAMINHO[tipo]}/brands`);
}

export function buscarModelos(tipo: TipoVeiculo, marca: string) {
  return pedir<OpcaoFipe[]>(`/${CAMINHO[tipo]}/brands/${marca}/models`);
}

export function buscarAnos(tipo: TipoVeiculo, marca: string, modelo: string) {
  return pedir<OpcaoFipe[]>(`/${CAMINHO[tipo]}/brands/${marca}/models/${modelo}/years`);
}

export async function buscarVeiculo(
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
  ano: string,
): Promise<VeiculoFipe> {
  const v = await pedir<{
    price: string;
    brand: string;
    model: string;
    modelYear: number;
    codeFipe: string;
    referenceMonth: string;
  }>(`/${CAMINHO[tipo]}/brands/${marca}/models/${modelo}/years/${ano}`);

  const valorCentavos = lerReaisEmCentavos(v.price);
  if (valorCentavos === null) throw new ErroFipe("A FIPE devolveu um valor que não entendi. Digite à mão.");
  return {
    marca: v.brand,
    modelo: v.model,
    anoModelo: v.modelYear,
    valorCentavos,
    codigoFipe: v.codeFipe,
    mesReferencia: v.referenceMonth,
  };
}
