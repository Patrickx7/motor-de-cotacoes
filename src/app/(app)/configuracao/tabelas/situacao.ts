// Situação de cada tabela hoje, pela R4: vale a da regional cuja vigência inclui
// a data; se mais de uma servir, a de vigente_de mais recente.

export interface TabelaComVigencia {
  id: string;
  regional_id: string;
  vigente_de: string;
  vigente_ate: string | null;
}

export type SituacaoDaTabela = "vigente" | "substituida" | "encerrada" | "futura";

export function situacoesDasTabelas(tabelas: TabelaComVigencia[], hoje: string) {
  const cobre = (t: TabelaComVigencia) => t.vigente_de <= hoje && (!t.vigente_ate || t.vigente_ate >= hoje);
  const valendo = new Map<string, string>();
  for (const t of tabelas.filter(cobre).sort((a, b) => b.vigente_de.localeCompare(a.vigente_de))) {
    if (!valendo.has(t.regional_id)) valendo.set(t.regional_id, t.id);
  }
  return new Map<string, SituacaoDaTabela>(
    tabelas.map((t) => [
      t.id,
      valendo.get(t.regional_id) === t.id
        ? "vigente"
        : cobre(t)
          ? "substituida"
          : t.vigente_de > hoje
            ? "futura"
            : "encerrada",
    ]),
  );
}

const dataCurta = (d: string) => d.split("-").reverse().join("/");

export function textoDaVigencia(t: { vigente_de: string; vigente_ate: string | null }) {
  return t.vigente_ate
    ? `${dataCurta(t.vigente_de)} a ${dataCurta(t.vigente_ate)}`
    : `desde ${dataCurta(t.vigente_de)}, sem fim`;
}

export const NOME_DA_SITUACAO: Record<SituacaoDaTabela, string> = {
  vigente: "Vigente",
  substituida: "Substituída",
  encerrada: "Encerrada",
  futura: "Futura",
};
