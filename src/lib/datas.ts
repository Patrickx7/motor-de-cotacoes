// Datas no fuso de São Paulo, como o vendedor enxerga o dia.

const FUSO = "America/Sao_Paulo";
const diaSP = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO });
const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO });
const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: FUSO });

/** O dia de um instante em São Paulo, "AAAA-MM-DD". */
export function diaEmSaoPaulo(iso: string | Date) {
  return diaSP.format(new Date(iso));
}

/** Dias entre duas datas "AAAA-MM-DD" (b − a). */
export function diasEntre(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** "Hoje, 10:20", "Ontem, 16:30" ou "15 dez, 10:20". */
export function quando(iso: string, hoje: string) {
  const data = new Date(iso);
  const dias = diasEntre(diaEmSaoPaulo(data), hoje);
  const dia = dias === 0 ? "Hoje" : dias === 1 ? "Ontem" : diaMes.format(data).replace(" de ", " ").replace(".", "");
  return `${dia}, ${hora.format(data)}`;
}
