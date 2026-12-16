import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Excluir } from "../../formulario";
import { Voltar } from "../../partes";
import { excluirRegional } from "../acoes";
import { FormularioDaRegional } from "../formulario-da-regional";

export const metadata: Metadata = { title: "Editar regional" };
export const instant = false;

export default async function PaginaEditarRegional({ params }: PageProps<"/configuracao/regionais/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();
  const [{ data: regionais }, { count: tabelas }] = await Promise.all([
    supabase.from("regionais").select("id, nome, regional_ufs(uf)"),
    supabase.from("tabelas").select("id", { count: "exact", head: true }).eq("regional_id", id),
  ]);
  const atual = regionais?.find((r) => r.id === id);
  if (!atual) notFound();

  return (
    <div className="max-w-3xl">
      <Voltar href="/configuracao/regionais" rotulo="Regionais" />
      <CabecalhoDePagina etiqueta="Configuração · Regional" titulo={atual.nome} />
      <FormularioDaRegional regionais={regionais ?? []} atual={atual} />
      <Excluir
        acao={excluirRegional.bind(null, atual.id)}
        oQue="esta regional"
        impedimento={
          tabelas
            ? `Não dá para excluir: a regional tem ${tabelas} ${tabelas === 1 ? "tabela" : "tabelas"} de preço. Exclua as tabelas antes.`
            : null
        }
      />
    </div>
  );
}
