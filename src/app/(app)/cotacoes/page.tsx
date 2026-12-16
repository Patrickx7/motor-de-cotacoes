import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { obterSessao } from "@/lib/auth/sessao";
import { MENSAGENS_FORA_DA_TABELA, type MotivoForaDaTabela } from "@/lib/cotacao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { quando } from "@/lib/datas";
import { formatarAnoModelo, formatarCentavos } from "@/lib/formatos";
import { HistoricoDeCotacoes, type ItemDoHistorico } from "./historico";

export const metadata: Metadata = { title: "Cotações" };
export const instant = false;

// O histórico mostra as mais recentes; as antigas continuam na página de cada negociação.
const LIMITE = 500;

interface Linha {
  id: string;
  numero: number;
  criada_em: string;
  criada_por: string;
  vendedor_nome: string;
  status: "ok" | "fora_da_tabela";
  motivo: string | null;
  plano_escolhido: string | null;
  mensalidade_escolhida_centavos: number | null;
  cupom_pct: number | null;
  valida_ate: string | null;
  token_publico: string;
  planos: { plano: string; nome: string }[] | null;
  mensagem: string | null;
  negociacoes: {
    id: string;
    numero: number;
    cliente_nome: string;
    cliente_celular: string;
    veiculo_marca: string | null;
    veiculo_modelo: string | null;
    veiculo_ano_modelo: number | null;
  } | null;
}

const dataCurta = (d: string) => d.split("-").reverse().join("/");

export default async function PaginaCotacoes() {
  const { supabase, perfil } = await obterSessao();
  const admin = perfil.papel === "admin";
  const hoje = hojeEmSaoPaulo();

  // Endereço público da proposta, para mandar ao cliente pelo WhatsApp.
  const cabecalhos = await headers();
  const host = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host");
  const protocolo = cabecalhos.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const origem = host ? `${protocolo}://${host}` : "";

  // RLS: o vendedor vê as que gerou; o admin vê as da equipe toda.
  const { data, error } = await supabase
    .from("cotacoes")
    .select(
      `id, numero, criada_em, criada_por, vendedor_nome, status, motivo, plano_escolhido,
       mensalidade_escolhida_centavos, cupom_pct, valida_ate, token_publico, planos:resultado->planos, mensagem:resultado->>mensagem,
       negociacoes(id, numero, cliente_nome, cliente_celular, veiculo_marca, veiculo_modelo, veiculo_ano_modelo)`,
    )
    .order("numero", { ascending: false })
    .limit(LIMITE)
    .returns<Linha[]>();

  const itens: ItemDoHistorico[] = (data ?? []).map((c) => {
    const n = c.negociacoes;
    const cliente = n?.cliente_nome ?? "Negociação não encontrada";
    const proposta = c.status === "ok" ? `/proposta/${c.token_publico}` : null;
    const primeiroNome = cliente.split(" ")[0];
    return {
      id: c.id,
      numero: c.numero,
      quando: quando(c.criada_em, hoje),
      cliente,
      negociacaoId: n?.id ?? null,
      negociacaoNumero: n?.numero ?? null,
      veiculo: [n?.veiculo_marca, n?.veiculo_modelo, n?.veiculo_ano_modelo ? formatarAnoModelo(n.veiculo_ano_modelo) : null]
        .filter(Boolean)
        .join(" "),
      plano: c.planos?.find((p) => p.plano === c.plano_escolhido)?.nome ?? null,
      mensalidade:
        c.mensalidade_escolhida_centavos !== null ? formatarCentavos(c.mensalidade_escolhida_centavos) : null,
      cupom: c.cupom_pct,
      situacao: c.status === "fora_da_tabela" ? "fora" : c.valida_ate && c.valida_ate < hoje ? "vencida" : "valida",
      validaAte: c.valida_ate ? dataCurta(c.valida_ate) : null,
      // O motor grava o código do motivo; a mensagem pronta fica no resultado.
      motivo:
        c.status === "fora_da_tabela"
          ? (c.mensagem ?? MENSAGENS_FORA_DA_TABELA[c.motivo as MotivoForaDaTabela] ?? c.motivo)
          : null,
      vendedorId: c.criada_por,
      vendedor: c.vendedor_nome,
      proposta,
      whatsapp:
        proposta && n?.cliente_celular
          ? `https://wa.me/55${n.cliente_celular}?text=${encodeURIComponent(
              `Olá, ${primeiroNome}! Segue a sua proposta de proteção veicular da AEGIS Seguros: ${origem}${proposta}`,
            )}`
          : null,
    };
  });

  return (
    <div>
      <CabecalhoDePagina
        etiqueta="Cotações"
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            Cotações
            <span className="rounded-md border border-areia-300 bg-white px-2 py-0.5 text-xs font-normal tracking-normal text-prata-600 tabular-nums">
              {itens.length === LIMITE ? `${LIMITE} mais recentes` : `${itens.length} ${itens.length === 1 ? "cotação" : "cotações"}`}
            </span>
          </span>
        }
        descricao={
          admin
            ? "Todas as cotações geradas pela equipe, com a proposta de cada uma."
            : "As cotações que você gerou, com a proposta de cada uma."
        }
        acoes={
          <Link href="/negociacoes/nova" className={estiloBotao.primario}>
            Nova negociação
          </Link>
        }
      />
      {error ? (
        <p role="alert" className="border-l-2 border-red-400 bg-red-50 px-4 py-3 text-red-900">
          Não consegui carregar as cotações. Atualize a página.
        </p>
      ) : (
        <HistoricoDeCotacoes itens={itens} mostrarVendedor={admin} />
      )}
    </div>
  );
}
