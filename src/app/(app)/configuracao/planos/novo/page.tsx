import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Voltar } from "../../partes";
import { FormularioDoPlano } from "../formulario-do-plano";

export const metadata: Metadata = { title: "Novo plano" };
export const instant = false;

export default async function PaginaNovoPlano() {
  const { supabase } = await exigirAdmin();
  const { data: regionais } = await supabase.from("regionais").select("id, nome, regional_ufs(uf)").order("nome");
  return (
    <div className="max-w-3xl">
      <Voltar href="/configuracao/planos" rotulo="Planos" />
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Novo plano"
        descricao="Depois de criar, monte os serviços e adicionais de cada regional e ponha a mensalidade nas tabelas de preço."
      />
      <FormularioDoPlano regionais={regionais ?? []} />
    </div>
  );
}
