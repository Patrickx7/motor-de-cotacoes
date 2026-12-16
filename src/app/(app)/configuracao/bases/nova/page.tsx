import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Voltar } from "../../partes";
import { FormularioDaBase } from "../formulario-da-base";

export const metadata: Metadata = { title: "Nova base" };
export const instant = false;

export default async function PaginaNovaBase() {
  const { supabase } = await exigirAdmin();
  const { data: regionais } = await supabase.from("regionais").select("id, nome, regional_ufs(uf)").order("nome");

  return (
    <div className="max-w-3xl">
      <Voltar href="/configuracao/bases" rotulo="Bases" />
      <CabecalhoDePagina etiqueta="Configuração" titulo="Nova base" />
      <FormularioDaBase regionais={regionais ?? []} />
    </div>
  );
}
