import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { obterSessao } from "@/lib/auth/sessao";
import { ufsDaBase } from "@/lib/dados/ufs-da-base";
import { FormularioNovaNegociacao } from "./formulario";

export const metadata: Metadata = { title: "Nova negociação" };
export const instant = false;

export default async function PaginaNovaNegociacao() {
  const { supabase, perfil } = await obterSessao();
  const ufs = perfil.base_id ? await ufsDaBase(supabase, perfil.base_id) : [];

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Negociações"
        titulo="Nova negociação"
        descricao="Cadastre o cliente e o veículo. Depois de salvar, você segue para a cotação dos planos."
      />
      <FormularioNovaNegociacao ufs={ufs} />
    </>
  );
}
