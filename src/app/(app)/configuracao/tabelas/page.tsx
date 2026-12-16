import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { formatarCentavos } from "@/lib/formatos";
import { Linha, Lista, Marca } from "../partes";
import { NOME_DA_SITUACAO, situacoesDasTabelas, textoDaVigencia } from "./situacao";

export const metadata: Metadata = { title: "Tabelas de preço" };
export const instant = false;

export default async function PaginaTabelas() {
  const { supabase } = await exigirAdmin();
  const [{ data: tabelas, error }, { data: regionais }] = await Promise.all([
    supabase
      .from("tabelas")
      .select("id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, faixas(count)")
      .order("vigente_de", { ascending: false }),
    supabase.from("regionais").select("id, nome").order("nome"),
  ]);
  const situacao = situacoesDasTabelas(tabelas ?? [], hojeEmSaoPaulo());

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Tabelas de preço"
        descricao="Cada regional tem tabelas com vigência. Na data da cotação vale a de início mais recente."
        acoes={
          <Link href="/configuracao/tabelas/nova" className={estiloBotao.primario}>
            Nova tabela
          </Link>
        }
      />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar as tabelas. Atualize a página.
        </p>
      ) : (
        <div className="space-y-10">
          {(regionais ?? []).map((r) => {
            const daRegional = (tabelas ?? []).filter((t) => t.regional_id === r.id);
            return (
              <section key={r.id}>
                <h2 className="mb-2 text-sm font-semibold text-marinho-800">{r.nome}</h2>
                <Lista vazio="Nenhuma tabela: esta regional não consegue cotar.">
                  {daRegional.map((t) => {
                    const s = situacao.get(t.id)!;
                    const faixas = (t.faixas as unknown as { count: number }[])[0]?.count ?? 0;
                    return (
                      <Linha
                        key={t.id}
                        href={`/configuracao/tabelas/${t.id}`}
                        titulo={t.nome}
                        marca={
                          <Marca tom={s === "vigente" ? "ok" : s === "futura" ? "neutro" : "apagado"}>
                            {NOME_DA_SITUACAO[s]}
                          </Marca>
                        }
                        detalhe={`${textoDaVigencia(t)} · adesão ${formatarCentavos(t.adesao_padrao_centavos)}`}
                        lado={`${faixas} ${faixas === 1 ? "faixa" : "faixas"}`}
                      />
                    );
                  })}
                </Lista>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
