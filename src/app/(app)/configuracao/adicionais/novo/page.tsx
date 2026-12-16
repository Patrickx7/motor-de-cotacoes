import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Voltar } from "../../partes";
import { FormularioDoAdicional } from "../formulario-do-adicional";

export const metadata: Metadata = { title: "Novo adicional" };
export const instant = false;

export default async function PaginaNovoAdicional() {
  const { supabase } = await exigirAdmin();
  const { data: todos } = await supabase.from("adicionais").select("id, nome").order("nome");
  return (
    <div className="max-w-2xl">
      <Voltar href="/configuracao/adicionais" rotulo="Adicionais" />
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Novo adicional"
        descricao="Depois de criar, inclua o adicional nos planos, em cada regional."
      />
      <FormularioDoAdicional todos={todos ?? []} />
    </div>
  );
}
