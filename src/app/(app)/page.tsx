import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { obterSessao } from "@/lib/auth/sessao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { diaEmSaoPaulo, quando } from "@/lib/datas";
import { formatarCentavos } from "@/lib/formatos";
import {
  COR_DA_ETAPA,
  COR_DA_SITUACAO,
  etapaEncerrada,
  nomeDaEtapa,
  situacaoDaNegociacao,
  type Etapa,
  type Situacao,
} from "@/lib/funil";

export const metadata: Metadata = { title: "Início" };
// Conteúdo do usuário logado: renderiza a cada requisição (ver layout).
export const instant = false;

interface Linha {
  id: string;
  numero: number;
  etapa: Etapa;
  cliente_nome: string;
  veiculo_marca: string | null;
  veiculo_modelo: string | null;
  motivo_perda: string | null;
  criada_em: string;
  atualizada_em: string;
  cotacoes: {
    numero: number;
    status: string;
    mensalidade_escolhida_centavos: number | null;
    valida_ate: string | null;
    criada_em: string;
  }[];
}

const dataPorExtenso = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

// Ordem de urgência na lista "Precisa de atenção".
const PESO: Record<Situacao["tom"], number> = { alerta: 0, atencao: 1, neutro: 2, perda: 3 };

function ultimaOk(l: Linha) {
  return l.cotacoes.filter((c) => c.status === "ok").sort((a, b) => b.numero - a.numero)[0];
}

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: number; nota: ReactNode }) {
  return (
    <div className="p-5 lg:p-6">
      <p className="text-sm text-prata-600">{rotulo}</p>
      <p className="mt-2 text-4xl font-[550] tracking-[-0.04em] text-marinho-950 tabular-nums">{valor}</p>
      <p className="mt-1.5 text-xs text-prata-600">{nota}</p>
    </div>
  );
}

function TituloDeLista({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-marinho-950">{titulo}</h2>
        <p className="text-sm text-prata-600">{descricao}</p>
      </div>
      <Link href="/negociacoes" className="shrink-0 text-sm font-medium text-marinho-600 hover:text-marinho-950">
        Ver funil
      </Link>
    </div>
  );
}

const linhaDaLista = "-mx-3 flex items-center gap-3 rounded-lg px-3 py-3.5 transition hover:bg-white";

export default async function PaginaInicio() {
  const { supabase, perfil } = await obterSessao();
  const primeiroNome = perfil.nome.split(" ")[0];
  const admin = perfil.papel === "admin";
  const hoje = hojeEmSaoPaulo();
  const mes = hoje.slice(0, 7);

  // RLS: o vendedor vê as dele; o admin vê as da equipe toda.
  const { data, error } = await supabase
    .from("negociacoes")
    .select(
      "id, numero, etapa, cliente_nome, veiculo_marca, veiculo_modelo, motivo_perda, criada_em, atualizada_em, cotacoes(numero, status, mensalidade_escolhida_centavos, valida_ate, criada_em)",
    )
    .order("atualizada_em", { ascending: false })
    .returns<Linha[]>();
  const linhas = data ?? [];

  const abertas = linhas.filter((l) => !etapaEncerrada(l.etapa));
  const novasHoje = linhas.filter((l) => diaEmSaoPaulo(l.criada_em) === hoje).length;

  const propostas = linhas.flatMap((l) => l.cotacoes.filter((c) => c.status === "ok"));
  const propostasHoje = propostas.filter((c) => diaEmSaoPaulo(c.criada_em) === hoje).length;
  const propostasMes = propostas.filter((c) => diaEmSaoPaulo(c.criada_em).startsWith(mes)).length;

  // A venda encerra a negociação: a data dela é a da última atualização.
  const vendas = linhas.filter((l) => l.etapa === "venda");
  const vendasHoje = vendas.filter((l) => diaEmSaoPaulo(l.atualizada_em) === hoje).length;
  const vendasMes = vendas.filter((l) => diaEmSaoPaulo(l.atualizada_em).startsWith(mes));
  const mensalidadeVendidaMes = vendasMes.reduce((t, l) => t + (ultimaOk(l)?.mensalidade_escolhida_centavos ?? 0), 0);

  const atencao = abertas
    .map((l) => ({ linha: l, situacao: situacaoDaNegociacao(l, hoje) }))
    .filter((a): a is { linha: Linha; situacao: Situacao } => a.situacao !== null)
    .sort((a, b) => PESO[a.situacao.tom] - PESO[b.situacao.tom]);
  const vencendo = atencao.filter((a) => a.situacao.tom === "alerta" || a.situacao.tom === "atencao").length;

  const recentes = linhas.slice(0, 6);
  const dataDeHoje = dataPorExtenso.format(new Date(`${hoje}T12:00:00Z`));

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Início"
        titulo={`Olá, ${primeiroNome}`}
        descricao={`${dataDeHoje.charAt(0).toUpperCase()}${dataDeHoje.slice(1)} · ${
          admin ? "resumo de toda a equipe" : "resumo das suas negociações"
        }`}
        acoes={
          <Link href="/negociacoes/nova" className={estiloBotao.primario}>
            Nova negociação
          </Link>
        }
      />

      {error ? (
        <p role="alert" className="border-l-2 border-red-400 bg-red-50 px-4 py-3 text-red-900">
          Não consegui carregar o resumo. Atualize a página.
        </p>
      ) : (
        <>
          {/* Um painel só, dividido por linhas finas (2×2 no celular, 4 lado a lado no computador). */}
          <section
            aria-label="Números do dia"
            className="grid grid-cols-2 overflow-hidden rounded-xl border border-areia-200 bg-white lg:grid-cols-4 [&>*]:border-areia-200 max-lg:[&>*:nth-child(-n+2)]:border-b max-lg:[&>*:nth-child(odd)]:border-r lg:[&>*:not(:last-child)]:border-r"
          >
            <Numero
              rotulo="Negociações abertas"
              valor={abertas.length}
              nota={`${novasHoje} ${novasHoje === 1 ? "nova" : "novas"} hoje`}
            />
            <Numero rotulo="Propostas enviadas hoje" valor={propostasHoje} nota={`${propostasMes} no mês`} />
            <Numero
              rotulo="Vendas hoje"
              valor={vendasHoje}
              nota={
                <>
                  {vendasMes.length} no mês
                  {mensalidadeVendidaMes > 0 && (
                    <span className="tabular-nums"> · {formatarCentavos(mensalidadeVendidaMes)}/mês</span>
                  )}
                </>
              }
            />
            <Numero rotulo="Propostas vencendo" valor={vencendo} nota="Vencidas ou vencem em até 2 dias" />
          </section>

          <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-5">
            <section className="min-w-0 lg:col-span-3">
              <TituloDeLista titulo="Precisa de atenção" descricao="Negociações abertas que pedem um próximo passo" />
              {atencao.length === 0 ? (
                <p className="border-t border-areia-200 py-6 text-sm text-prata-600">
                  Nada pendente por agora. Todas as propostas estão em dia.
                </p>
              ) : (
                <ul className="border-t border-areia-200">
                  {atencao.slice(0, 6).map(({ linha: l, situacao }) => (
                    <li key={l.id} className="border-b border-areia-200">
                      <Link href={`/negociacoes/${l.id}`} className={linhaDaLista}>
                        <span aria-hidden className={`size-2 shrink-0 rounded-full ${COR_DA_ETAPA[l.etapa].ponto}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-marinho-950">{l.cliente_nome}</span>
                          <span className="block truncate text-sm text-prata-600">
                            {[l.veiculo_marca, l.veiculo_modelo].filter(Boolean).join(" ")} · {nomeDaEtapa(l.etapa)}
                          </span>
                        </span>
                        <span className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${COR_DA_SITUACAO[situacao.tom]}`}>
                          {situacao.texto}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {atencao.length > 6 && (
                <p className="mt-3 text-sm text-prata-600">
                  E mais {atencao.length - 6} no{" "}
                  <Link href="/negociacoes" className="font-medium text-marinho-700 underline-offset-4 hover:underline">
                    funil
                  </Link>
                  .
                </p>
              )}
            </section>

            <section className="min-w-0 lg:col-span-2">
              <TituloDeLista titulo="Movimentações recentes" descricao="As últimas negociações que mudaram" />
              {recentes.length === 0 ? (
                <p className="border-t border-areia-200 py-6 text-sm text-prata-600">
                  Nenhuma negociação ainda.{" "}
                  <Link href="/negociacoes/nova" className="font-medium text-marinho-700 underline-offset-4 hover:underline">
                    Comece a primeira
                  </Link>
                  .
                </p>
              ) : (
                <ul className="border-t border-areia-200">
                  {recentes.map((l) => (
                    <li key={l.id} className="border-b border-areia-200">
                      <Link href={`/negociacoes/${l.id}`} className={linhaDaLista}>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-marinho-950">{l.cliente_nome}</span>
                          <span className="flex items-center gap-1.5 text-sm text-prata-600">
                            <span aria-hidden className={`size-1.5 rounded-full ${COR_DA_ETAPA[l.etapa].ponto}`} />
                            {nomeDaEtapa(l.etapa)}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-prata-500 tabular-nums">
                          {quando(l.atualizada_em, hoje)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
