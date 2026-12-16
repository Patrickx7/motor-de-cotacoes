import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Abas, Etiquetas, GRUPOS, Linha, Lista } from "../partes";

export const metadata: Metadata = { title: "Regionais" };
export const instant = false;

export default async function PaginaRegionais() {
  const { supabase } = await exigirAdmin();
  const { data: regionais, error } = await supabase
    .from("regionais")
    .select("id, nome, regional_ufs(uf), tabelas(id)")
    .order("nome");

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Regionais e bases"
        descricao="A regional define a tabela de preço pelo estado onde o veículo circula."
        acoes={
          <Link href="/configuracao/regionais/nova" className={estiloBotao.primario}>
            Nova regional
          </Link>
        }
      />
      <Abas abas={GRUPOS.regioes} atual="/configuracao/regionais" />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar as regionais. Atualize a página.
        </p>
      ) : (
        <Lista vazio="Nenhuma regional cadastrada.">
          {(regionais ?? []).map((r) => (
            <Linha
              key={r.id}
              href={`/configuracao/regionais/${r.id}`}
              titulo={r.nome}
              detalhe={
                r.regional_ufs.length ? (
                  <>
                    {r.regional_ufs.length} {r.regional_ufs.length === 1 ? "estado" : "estados"}
                    <Etiquetas itens={r.regional_ufs.map((u) => u.uf).sort()} />
                  </>
                ) : (
                  "Nenhum estado"
                )
              }
              lado={`${r.tabelas.length} ${r.tabelas.length === 1 ? "tabela" : "tabelas"}`}
            />
          ))}
        </Lista>
      )}
    </>
  );
}
