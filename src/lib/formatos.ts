// Formatos de tela: dinheiro, celular e placa. Funções puras (testadas em
// tests/formatos.test.ts), usadas no navegador e no servidor.

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 2499900 → "R$ 24.999,00" */
export function formatarCentavos(centavos: number) {
  return reais.format(centavos / 100).replace(/ /g, " ");
}

/**
 * Lê um valor em reais como o vendedor digita ou como a FIPE escreve
 * ("R$ 85.432,10", "85432,1", "85432") e devolve centavos. Inválido → null.
 */
export function lerReaisEmCentavos(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(limpo)) return null;
  const [inteiro, decimal = ""] = limpo.replace(/\./g, "").split(",");
  return Number(inteiro) * 100 + Number(decimal.padEnd(2, "0"));
}

/** Só os dígitos do celular; válido com DDD: 10 ou 11 dígitos. */
export function digitosCelular(texto: string) {
  return texto.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
}

/** "11987654321" → "(11) 98765-4321" (formata enquanto digita, também). */
export function formatarCelular(texto: string) {
  const d = digitosCelular(texto).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  const corte = resto.length > 8 ? 5 : 4;
  if (resto.length <= corte) return `(${ddd}) ${resto}`;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/** Placa antiga (ABC1234) ou Mercosul (ABC1D23), sem traço e em maiúsculas. */
export function normalizarPlaca(texto: string) {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function placaValida(placa: string) {
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa);
}

/** A FIPE usa 32000 para "zero quilômetro". */
export const ANO_ZERO_KM = 32000;

export function formatarAnoModelo(ano: number | null | undefined) {
  if (!ano) return "—";
  return ano === ANO_ZERO_KM ? "Zero km" : String(ano);
}
