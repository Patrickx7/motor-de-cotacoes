import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { obterSessao } from "@/lib/auth/sessao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { formatarAnoModelo, formatarCentavos } from "@/lib/formatos";
import { quando } from "@/lib/datas";
import { situacaoDaNegociacao, type Etapa } from "@/lib/funil";
import { QuadroDoFunil, type ItemDoQuadro } from "./quadro";

export const metadata: Metadata = { title: "Funil de vendas" };
export const instant = false;

interface Linha {
  id: string;
  numero: number;
  etapa: Etapa;
  cliente_nome: string;
  veiculo_marca: string | null;
  veiculo_modelo: string | null;
  veiculo_ano_modelo: number | null;
  motivo_perda: string | null;
  atualizada_em: string;
  vendedor_id: string;
  perfis: { nome: string } | null;
  cotacoes: {
    numero: number;
    status: string;
    mensalidade_escolhida_centavos: number | null;
    valida_ate: string | null;
    token_publico: string;
  }[];
}

export default async function PaginaFunil() {
  const { supabase, perfil } = await obterSessao();
  const admin = perfil.papel === "admin";
  const hoje = hojeEmSaoPaulo();

  // RLS: o vendedor vê só as dele; o admin vê todas (e filtra por vendedor).
  const { data, error } = await supabase
    .from("negociacoes")
    .select(
      "id, numero, etapa, cliente_nome, veiculo_marca, veiculo_modelo, veiculo_ano_modelo, motivo_perda, atualizada_em, vendedor_id, perfis(nome), cotacoes(numero, status, mensalidade_escolhida_centavos, valida_ate, token_publico)",
    )
    .order("atualizada_em", { ascending: false })
    .returns<Linha[]>();

  const itens: ItemDoQuadro[] = (data ?? []).map((l) => {
    const ultima = l.cotacoes.filter((c) => c.status === "ok").sort((a, b) => b.numero - a.numero)[0];
    const partes = l.cliente_nome.trim().split(/\s+/);
    return {
      id: l.id,
      numero: l.numero,
      etapa: l.etapa,
      cliente: l.cliente_nome,
      iniciais: (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase(),
      veiculo: [l.veiculo_marca, l.veiculo_modelo].filter(Boolean).join(" "),
      ano: l.veiculo_ano_modelo !== null ? formatarAnoModelo(l.veiculo_ano_modelo) : null,
      mensalidadeCentavos: ultima?.mensalidade_escolhida_centavos ?? null,
      mensalidade: ultima?.mensalidade_escolhida_centavos != null ? formatarCentavos(ultima.mensalidade_escolhida_centavos) : null,
      proposta: ultima ? `/proposta/${ultima.token_publico}` : null,
      situacao: situacaoDaNegociacao(l, hoje),
      quando: quando(l.atualizada_em, hoje),
      vendedorId: l.vendedor_id,
      vendedor: l.perfis?.nome ?? null,
    };
  });

  return (
    <div>
      <CabecalhoDePagina
        etiqueta="Negociações"
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            Funil de vendas
            <span className="rounded-md border border-areia-300 bg-white px-2 py-0.5 text-xs font-normal tracking-normal text-prata-600 tabular-nums">
              {itens.length} {itens.length === 1 ? "negociação" : "negociações"}
            </span>
          </span>
        }
        descricao="Acompanhe cada negociação, do primeiro contato até a venda."
        acoes={
          <Link href="/negociacoes/nova" className={estiloBotao.primario}>
            Nova negociação
          </Link>
        }
      />

      {error ? (
        <p role="alert" className="border-l-2 border-red-400 bg-red-50 px-4 py-3 text-red-900">
          Não consegui carregar o funil. Atualize a página.
        </p>
      ) : (
        <QuadroDoFunil inicial={itens} mostrarVendedor={admin} />
      )}
    </div>
  );
}
