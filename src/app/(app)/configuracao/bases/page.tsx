import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Abas, GRUPOS, Linha, Lista } from "../partes";
import { NOME_DO_PUBLICO } from "./formulario-da-base";

export const metadata: Metadata = { title: "Bases" };
export const instant = false;

export default async function PaginaBases() {
  const { supabase } = await exigirAdmin();
  const [{ data: bases, error }, { data: regionais }, { data: perfis }] = await Promise.all([
    supabase.from("bases").select("id, nome, publico, base_regionais(regional_id)").order("nome"),
    supabase.from("regionais").select("id, nome"),
    supabase.from("perfis").select("base_id").eq("ativo", true),
  ]);
  const nomeDaRegional = new Map((regionais ?? []).map((r) => [r.id, r.nome]));
  const totalDeRegionais = regionais?.length ?? 0;

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Regionais e bases"
        descricao="A base é a equipe de vendas: define em quais regionais quem é dela pode cotar."
        acoes={
          <Link href="/configuracao/bases/nova" className={estiloBotao.primario}>
            Nova base
          </Link>
        }
      />
      <Abas abas={GRUPOS.regioes} atual="/configuracao/bases" />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar as bases. Atualize a página.
        </p>
      ) : (
        <Lista vazio="Nenhuma base cadastrada.">
          {(bases ?? []).map((b) => {
            const atende =
              b.base_regionais.length === totalDeRegionais && totalDeRegionais > 0
                ? "Todas as regionais"
                : b.base_regionais.map((r) => nomeDaRegional.get(r.regional_id)).join(", ") || "Nenhuma regional";
            const pessoas = (perfis ?? []).filter((p) => p.base_id === b.id).length;
            return (
              <Linha
                key={b.id}
                href={`/configuracao/bases/${b.id}`}
                titulo={b.nome}
                detalhe={`${NOME_DO_PUBLICO[b.publico] ?? b.publico} · ${atende}`}
                lado={`${pessoas} ${pessoas === 1 ? "usuário" : "usuários"}`}
              />
            );
          })}
        </Lista>
      )}
    </>
  );
}
