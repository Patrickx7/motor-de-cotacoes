import { diasEntre } from "./datas";

// As etapas do funil, na ordem. O banco aceita exatamente estes valores (check em negociacoes.etapa).

export const ETAPAS = [
  { id: "novo_lead", nome: "Novo lead" },
  { id: "cotacao", nome: "Cotação" },
  { id: "em_negociacao", nome: "Em negociação" },
  { id: "venda", nome: "Venda" },
  { id: "perdida", nome: "Perdida" },
] as const;

export type Etapa = (typeof ETAPAS)[number]["id"];

export const IDS_ETAPAS = ETAPAS.map((e) => e.id) as [Etapa, ...Etapa[]];

export function nomeDaEtapa(id: string) {
  return ETAPAS.find((e) => e.id === id)?.nome ?? id;
}

/** Venda e Perdida encerram a negociação: não dá mais para gerar cotação. */
export function etapaEncerrada(id: string) {
  return id === "venda" || id === "perdida";
}

/** Cor de cada etapa: marinho nas abertas (do claro ao escuro), dourado na venda, vermelho apagado na perda. */
export const COR_DA_ETAPA: Record<Etapa, { fio: string; ponto: string; descricao: string }> = {
  novo_lead: { fio: "border-t-prata-400", ponto: "bg-prata-400", descricao: "Primeiro contato, ainda sem cotação" },
  cotacao: { fio: "border-t-marinho-400", ponto: "bg-marinho-400", descricao: "Cotação gerada e proposta enviada" },
  em_negociacao: { fio: "border-t-marinho-700", ponto: "bg-marinho-700", descricao: "Conversando para fechar" },
  venda: { fio: "border-t-dourado-400", ponto: "bg-dourado-400", descricao: "Negócio fechado" },
  perdida: { fio: "border-t-[#b4574e]", ponto: "bg-[#b4574e]", descricao: "Encerrada sem venda" },
};

/** Uma etiqueta sobre a negociação, sempre tirada de dados reais. */
export interface Situacao {
  tom: "neutro" | "atencao" | "alerta" | "perda";
  texto: string;
}

export const COR_DA_SITUACAO: Record<Situacao["tom"], string> = {
  neutro: "bg-creme-200 text-marinho-800",
  atencao: "bg-dourado-100 text-dourado-700",
  alerta: "bg-red-50 text-red-800",
  perda: "bg-red-50 text-red-800",
};

interface CotacaoResumida {
  numero: number;
  status: string;
  valida_ate: string | null;
}

/** A situação da proposta: validade da última cotação, a falta dela, ou o motivo da perda. */
export function situacaoDaNegociacao(
  n: { etapa: string; motivo_perda: string | null; cotacoes: CotacaoResumida[] },
  hoje: string,
): Situacao | null {
  if (n.etapa === "perdida") return n.motivo_perda ? { tom: "perda", texto: n.motivo_perda } : null;
  if (n.etapa === "venda") return null;
  const ultima = n.cotacoes.filter((c) => c.status === "ok").sort((a, b) => b.numero - a.numero)[0];
  if (!ultima) {
    const fora = n.cotacoes.some((c) => c.status === "fora_da_tabela");
    return { tom: "neutro", texto: fora ? "Fora da tabela" : "Sem cotação" };
  }
  if (!ultima.valida_ate) return null;
  const faltam = diasEntre(hoje, ultima.valida_ate);
  if (faltam < 0) return { tom: "alerta", texto: "Proposta vencida" };
  if (faltam === 0) return { tom: "atencao", texto: "Proposta vence hoje" };
  if (faltam <= 2) return { tom: "atencao", texto: `Proposta vence em ${faltam} ${faltam === 1 ? "dia" : "dias"}` };
  return null;
}
