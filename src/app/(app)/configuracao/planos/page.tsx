import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { NOME_DO_TIPO_DE_VEICULO } from "@/lib/configuracao";
import { Abas, GRUPOS, Linha, Lista } from "../partes";

export const metadata: Metadata = { title: "Planos" };
export const instant = false;

export default async function PaginaPlanos() {
  const { supabase } = await exigirAdmin();
  const [{ data: planos, error }, { count: totalDeRegionais }] = await Promise.all([
    supabase
      .from("planos")
      .select("id, nome, descricao, tipo_veiculo, ordem, plano_regionais(regional_id), plano_servicos(regional_id)")
      .order("ordem")
      .order("nome"),
    supabase.from("regionais").select("id", { count: "exact", head: true }),
  ]);

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Planos e serviços"
        descricao="O que cada plano inclui em cada regional. A mensalidade fica nas tabelas de preço."
        acoes={
          <Link href="/configuracao/planos/novo" className={estiloBotao.primario}>
            Novo plano
          </Link>
        }
      />
      <Abas abas={GRUPOS.produtos} atual="/configuracao/planos" />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar os planos. Atualize a página.
        </p>
      ) : (
        <Lista vazio="Nenhum plano cadastrado.">
          {(planos ?? []).map((p) => {
            const regionais = p.plano_regionais.length;
            const tipo = p.tipo_veiculo
              ? NOME_DO_TIPO_DE_VEICULO[p.tipo_veiculo as keyof typeof NOME_DO_TIPO_DE_VEICULO]
              : "Qualquer veículo";
            return (
              <Linha
                key={p.id}
                href={`/configuracao/planos/${p.id}`}
                titulo={p.nome}
                detalhe={[tipo, p.descricao].filter(Boolean).join(" · ")}
                lado={
                  regionais === totalDeRegionais
                    ? "Todas as regionais"
                    : `${regionais} ${regionais === 1 ? "regional" : "regionais"}`
                }
              />
            );
          })}
        </Lista>
      )}
    </>
  );
}
