import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Excluir } from "../../formulario";
import { Voltar } from "../../partes";
import { excluirBase, usoDaBase } from "../acoes";
import { FormularioDaBase } from "../formulario-da-base";

export const metadata: Metadata = { title: "Editar base" };
export const instant = false;

export default async function PaginaEditarBase({ params }: PageProps<"/configuracao/bases/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();
  const [{ data: base }, { data: regionais }, impedimento] = await Promise.all([
    supabase.from("bases").select("id, nome, publico, base_regionais(regional_id)").eq("id", id).maybeSingle(),
    supabase.from("regionais").select("id, nome, regional_ufs(uf)").order("nome"),
    usoDaBase(id),
  ]);
  if (!base) notFound();

  return (
    <div className="max-w-3xl">
      <Voltar href="/configuracao/bases" rotulo="Bases" />
      <CabecalhoDePagina etiqueta="Configuração · Base" titulo={base.nome} />
      <FormularioDaBase
        regionais={regionais ?? []}
        atual={{ ...base, regionais: base.base_regionais.map((r) => r.regional_id) }}
      />
      <Excluir acao={excluirBase.bind(null, base.id)} oQue="esta base" impedimento={impedimento} />
    </div>
  );
}
