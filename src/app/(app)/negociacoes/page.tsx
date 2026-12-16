import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { obterSessao } from "@/lib/auth/sessao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { formatarAnoModelo, formatarCentavos } from "@/lib/formatos";
import type { Etapa } from "@/lib/funil";
import { QuadroDoFunil, type ItemDoQuadro, type Situacao } from "./quadro";

export const metadata: Metadata = { title: "Funil de vendas" };
export const instant = false;

const FUSO = "America/Sao_Paulo";
const diaSP = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO });
const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO });
const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: FUSO });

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

/** Dias entre duas datas "AAAA-MM-DD" (b − a). */
function diasEntre(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** "Hoje, 10:20", "Ontem, 16:30" ou "15 de dez., 10:20". */
function quando(iso: string, hoje: string) {
  const data = new Date(iso);
  const dias = diasEntre(diaSP.format(data), hoje);
  const dia = dias === 0 ? "Hoje" : dias === 1 ? "Ontem" : diaMes.format(data).replace(" de ", " ").replace(".", "");
  return `${dia}, ${hora.format(data)}`;
}

/** A situação da proposta, com dados reais: validade da última cotação, ou a falta dela. */
function situacao(l: Linha, hoje: string): Situacao | null {
  if (l.etapa === "perdida") return l.motivo_perda ? { tom: "perda", texto: l.motivo_perda } : null;
  if (l.etapa === "venda") return null;
  const ultima = l.cotacoes.filter((c) => c.status === "ok").sort((a, b) => b.numero - a.numero)[0];
  if (!ultima) {
    const fora = l.cotacoes.some((c) => c.status === "fora_da_tabela");
    return { tom: "neutro", texto: fora ? "Fora da tabela" : "Sem cotação" };
  }
  if (!ultima.valida_ate) return null;
  const faltam = diasEntre(hoje, ultima.valida_ate);
  if (faltam < 0) return { tom: "alerta", texto: "Proposta vencida" };
  if (faltam === 0) return { tom: "atencao", texto: "Proposta vence hoje" };
  if (faltam <= 2) return { tom: "atencao", texto: `Proposta vence em ${faltam} ${faltam === 1 ? "dia" : "dias"}` };
  return null;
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
      situacao: situacao(l, hoje),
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
