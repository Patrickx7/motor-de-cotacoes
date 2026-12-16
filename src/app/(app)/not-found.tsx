import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";

export const metadata: Metadata = { title: "Não encontrado" };

// Dentro do sistema (com o menu ao lado): o mesmo cabeçalho das outras telas.
export default function NaoEncontradoNoSistema() {
  return (
    <CabecalhoDePagina
      etiqueta="Erro 404"
      titulo="Não encontrado"
      descricao="Este endereço não existe ou o registro foi removido. Use o menu ou volte ao início."
      acoes={
        <Link href="/" className={estiloBotao.primario}>
          Voltar ao início
        </Link>
      }
    />
  );
}
