// Funções puras usadas pela Configuração (testadas em tests/configuracao.test.ts).

/** "Centro-Oeste" → "centro-oeste"; o banco só aceita a-z, 0-9, "_" e "-" no id. */
export function criarId(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

/** O primeiro id livre: "sul", "sul-2", "sul-3"… */
export function primeiroIdLivre(base: string, usados: Iterable<string>) {
  const ocupados = new Set(usados);
  if (!ocupados.has(base)) return base;
  let n = 2;
  while (ocupados.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** "7" → 700 bps; "7,5" → 750; aceita até 2 casas. Inválido → null. */
export function lerPercentualEmBps(texto: string): number | null {
  const limpo = texto.replace(/%|\s/g, "");
  if (!/^\d{1,3}(,\d{1,2})?$/.test(limpo)) return null;
  const [inteiro, decimal = ""] = limpo.split(",");
  return Number(inteiro) * 100 + Number(decimal.padEnd(2, "0"));
}

/** 750 → "7,5" */
export function formatarBps(bps: number) {
  return (bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** Centavos para o que se digita num campo de dinheiro: 24999 → "249,99". */
export function centavosParaCampo(centavos: number | null | undefined) {
  if (centavos === null || centavos === undefined) return "";
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

export const NOME_DO_TIPO_DE_VEICULO = { carro: "Carro", moto: "Moto", caminhao: "Caminhão" } as const;
export const NOME_DO_TIPO_DE_SERVICO: Record<string, string> = { assistencia: "Assistência", beneficio: "Benefício" };
