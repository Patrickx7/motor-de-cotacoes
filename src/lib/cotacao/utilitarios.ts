// Funções pequenas usadas pelo motor: normalização de nomes (R7),
// arredondamento (R17) e datas.

/**
 * R7: tira acento, passa para maiúscula e apaga tudo que não for letra ou número.
 * "VW - VolksWagen" → "VWVOLKSWAGEN"; "Toro Freedom 2.0 16V" → "TOROFREEDOM2016V".
 */
export function normalizarNome(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * R17: divisão inteira arredondando meio centavo para cima.
 * Só é usada com valores positivos (participação percentual e cupom).
 */
export function dividirArredondando(dividendo: number, divisor: number): number {
  return Math.floor((2 * dividendo + divisor) / (2 * divisor));
}

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Confere se é uma data real no formato AAAA-MM-DD. */
export function dataValida(data: unknown): data is string {
  if (typeof data !== "string") return false;
  const m = FORMATO_DATA.exec(data);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === data;
}

/** Soma dias a uma data AAAA-MM-DD, sem depender do fuso do servidor. */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const r = new Date(Date.UTC(a, m - 1, d + dias));
  return r.toISOString().slice(0, 10);
}

export function inteiroNaoNegativo(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor >= 0;
}
