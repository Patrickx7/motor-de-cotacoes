import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Linha, Lista } from "./partes";

export const metadata: Metadata = { title: "Configuração" };
export const instant = false;

// No computador, o menu lateral já leva a cada parte; esta página é a entrada
// da Configuração no celular, onde a barra de baixo tem um item só.
const PARTES = [
  {
    href: "/configuracao/regionais",
    titulo: "Regionais e bases",
    detalhe: "Os estados de cada regional e as regionais que cada base atende",
  },
  {
    href: "/configuracao/planos",
    titulo: "Planos e serviços",
    detalhe: "O que cada plano inclui em cada regional, serviços e adicionais",
  },
  { href: "/configuracao/tabelas", titulo: "Tabelas de preço", detalhe: "Vigência, adesão e os valores de cada faixa" },
  { href: "/configuracao/usuarios", titulo: "Usuários", detalhe: "Quem entra no sistema, com papel e base" },
];

export default async function PaginaConfiguracao() {
  await exigirAdmin();
  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Configuração"
        descricao="O que o motor usa para cotar. Uma mudança aqui já vale na próxima cotação."
      />
      <Lista vazio="">
        {PARTES.map((p) => (
          <Linha key={p.href} href={p.href} titulo={p.titulo} detalhe={p.detalhe} />
        ))}
      </Lista>
    </>
  );
}
