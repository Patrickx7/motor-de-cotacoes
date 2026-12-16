import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Voltar } from "../../partes";
import { FormularioDaRegional } from "../formulario-da-regional";

export const metadata: Metadata = { title: "Nova regional" };
export const instant = false;

export default async function PaginaNovaRegional() {
  const { supabase } = await exigirAdmin();
  const { data: regionais } = await supabase.from("regionais").select("id, nome, regional_ufs(uf)");

  return (
    <div className="max-w-3xl">
      <Voltar href="/configuracao/regionais" rotulo="Regionais" />
      <CabecalhoDePagina etiqueta="Configuração" titulo="Nova regional" />
      <FormularioDaRegional regionais={regionais ?? []} />
    </div>
  );
}
