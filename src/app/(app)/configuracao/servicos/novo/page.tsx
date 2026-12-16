import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Voltar } from "../../partes";
import { FormularioDoServico } from "../formulario-do-servico";

export const metadata: Metadata = { title: "Novo serviço" };
export const instant = false;

export default async function PaginaNovoServico() {
  await exigirAdmin();
  return (
    <div className="max-w-2xl">
      <Voltar href="/configuracao/servicos" rotulo="Serviços" />
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Novo serviço"
        descricao="Depois de criar, inclua o serviço nos planos, em cada regional."
      />
      <FormularioDoServico />
    </div>
  );
}
