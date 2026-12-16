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
