// Carrega o dados.json da raiz do projeto para os testes.
// O arquivo não vai para o repositório (tem a tabela de preços da operação):
// sem ele, os testes que dependem das tabelas são pulados com um aviso.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { DadosCotacao, EntradaCotacao } from "@/lib/cotacao";

const caminho = fileURLToPath(new URL("../dados.json", import.meta.url));

export const temDados = existsSync(caminho);

let cache: DadosCotacao | null = null;

/** Uma cópia nova a cada chamada, para os testes poderem alterar sem afetar os outros. */
export function carregarDados(): DadosCotacao {
  if (!cache) cache = JSON.parse(readFileSync(caminho, "utf8")) as DadosCotacao;
  return structuredClone(cache);
}

/** Entrada do caso P01 (Creta em SP), usada como base nos testes de regras. */
export const ENTRADA_BASE: EntradaCotacao = {
  data: "2026-12-14",
  base: "ligados-internos",
  uf: "SP",
  tipo: "carro",
  marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.",
  ano_modelo: 2018,
  valor_fipe_centavos: 7782900,
};
