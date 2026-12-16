import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { obterSessao } from "@/lib/auth/sessao";

export const metadata: Metadata = { title: "Início" };
// Conteúdo do usuário logado: renderiza a cada requisição (ver layout).
export const instant = false;

export default async function PaginaInicio() {
  const { perfil } = await obterSessao();
  const primeiroNome = perfil.nome.split(" ")[0];

  return (
    <CabecalhoDePagina
      etiqueta="Início"
      titulo={`Olá, ${primeiroNome}`}
      descricao="Comece uma negociação: cadastre o cliente e o veículo e siga para a cotação."
      acoes={
        <Link href="/negociacoes/nova" className={estiloBotao.primario}>
          Nova negociação
        </Link>
      }
    />
  );
}
