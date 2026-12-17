import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { IconeWhatsapp } from "@/components/ui/icone-whatsapp";
import type { ResultadoOk } from "@/lib/cotacao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { diaEmSaoPaulo } from "@/lib/datas";
import { formatarAnoModelo, formatarCelular, formatarCentavos } from "@/lib/formatos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { BotaoImprimir } from "./imprimir";

// Página pública (sem login): lida pelo token aleatório, que não dá para adivinhar.
export const instant = false;
export const metadata: Metadata = {
  title: "Proposta de proteção veicular",
  robots: { index: false, follow: false },
};

const TIPOS: Record<string, string> = { carro: "Carro", moto: "Moto", caminhao: "Caminhão" };
const dataCurta = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

interface Proposta {
  numero: number;
  criada_em: string;
  status: string;
  vendedor_nome: string;
  vendedor_whatsapp: string | null;
  valor_fipe_centavos: number;
  plano_escolhido: string | null;
  valida_ate: string | null;
  resultado: ResultadoOk;
  negociacoes: {
    cliente_nome: string;
    veiculo_tipo: string;
    veiculo_marca: string;
    veiculo_modelo: string;
    veiculo_ano_modelo: number | null;
    veiculo_placa: string | null;
    veiculo_uf: string | null;
  };
}

function Secao({ numero, titulo, children }: { numero: string; titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-prata-200 px-6 py-7 sm:px-10">
      <h2 className="mb-4 flex items-baseline gap-3 text-xs font-semibold tracking-[0.24em] text-marinho-700 uppercase">
        <span className="text-dourado-600 tabular-nums">{numero}</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Linha({ rotulo, children, forte }: { rotulo: string; children: ReactNode; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-prata-200 py-2.5 last:border-0">
      <dt className="text-sm text-prata-600">{rotulo}</dt>
      <dd className={`text-right tabular-nums ${forte ? "font-semibold text-marinho-950" : "text-marinho-900"}`}>
        {children}
      </dd>
    </div>
  );
}

export default async function PaginaProposta({ params }: PageProps<"/proposta/[token]">) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();

  // Chave secreta só aqui no servidor, e só para ler esta cotação pelo token.
  const { data } = await criarClienteAdmin()
    .from("cotacoes")
    .select(
      `numero, criada_em, status, vendedor_nome, vendedor_whatsapp, valor_fipe_centavos, plano_escolhido, valida_ate, resultado,
       negociacoes(cliente_nome, veiculo_tipo, veiculo_marca, veiculo_modelo, veiculo_ano_modelo, veiculo_placa, veiculo_uf)`,
    )
    .eq("token_publico", token)
    .maybeSingle<Proposta>();
  if (!data || data.status !== "ok") notFound();

  const r = data.resultado;
  const plano = r.planos.find((p) => p.plano === data.plano_escolhido);
  if (!plano) notFound();
  const n = data.negociacoes;
  const vencida = data.valida_ate !== null && data.valida_ate < hojeEmSaoPaulo();
  const adicionais = plano.adicionais_oferecidos.filter((a) => a.marcado);
  const primeiroNome = data.vendedor_nome.split(" ")[0];
  const whatsapp = data.vendedor_whatsapp
    ? `https://wa.me/55${data.vendedor_whatsapp}?text=${encodeURIComponent(
        `Olá, ${primeiroNome}! Vi a proposta nº ${data.numero} da AEGIS Seguros.`,
      )}`
    : null;
  const participacao =
    r.participacao.tipo === "percentual" && r.participacao.bps !== null
      ? `${formatarCentavos(r.participacao.valor_centavos)} (${(r.participacao.bps / 100).toLocaleString("pt-BR")}% do valor FIPE)`
      : formatarCentavos(r.participacao.valor_centavos);

  return (
    <main className="min-h-dvh bg-creme-100 py-0 sm:py-10 print:bg-white print:py-0">
      <article className="mx-auto max-w-3xl bg-white shadow-sm sm:border sm:border-prata-200 print:max-w-none print:border-0 print:shadow-none print:[print-color-adjust:exact]">
        <header className="relative overflow-hidden bg-marinho-950 px-6 pt-7 pb-8 text-white sm:px-10 print:bg-marinho-950">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-20 right-24 h-[160%] w-28 origin-top rotate-[28deg] bg-gradient-to-b from-dourado-300/25 to-transparent blur-2xl print:hidden"
          />
          <div className="relative flex items-start justify-between gap-4">
            <Image src="/marca/aegis-logo-claro.webp" alt="AEGIS Seguros" width={800} height={278} priority className="h-auto w-36" />
            <BotaoImprimir />
          </div>
          <p className="relative mt-8 text-xs font-semibold tracking-[0.28em] text-dourado-300 uppercase">
            Proposta nº {data.numero}
          </p>
          <h1 className="relative mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Proteção veicular para {n.cliente_nome.split(" ")[0]}</h1>
          <p className="relative mt-2 text-sm text-marinho-200">
            Emitida em {dataCurta(diaEmSaoPaulo(data.criada_em))}
            {data.valida_ate && ` · válida até ${dataCurta(data.valida_ate)}`}
          </p>
        </header>

        {vencida && (
          <p className="border-l-2 border-dourado-400 bg-dourado-50 px-6 py-3 text-sm text-marinho-900 sm:px-10">
            Esta proposta venceu em {dataCurta(data.valida_ate!)}. Fale com {primeiroNome} para receber os valores atualizados.
          </p>
        )}

        <section className="px-6 py-8 sm:px-10">
          <p className="text-sm text-prata-600">Plano {plano.nome}</p>
          <p className="mt-1 tabular-nums">
            <span className="text-4xl font-[550] tracking-[-0.035em] text-marinho-950 sm:text-5xl">
              {formatarCentavos(plano.mensalidade_final_centavos)}
            </span>
            <span className="ml-1.5 text-prata-600">por mês</span>
          </p>
          <p className="mt-2 text-marinho-800 tabular-nums">
            {plano.adesao_final_centavos > 0
              ? `Adesão única de ${formatarCentavos(plano.adesao_final_centavos)}`
              : "Sem taxa de adesão"}
          </p>
        </section>

        <Secao numero="01" titulo="Veículo">
          <dl>
            <Linha rotulo="Veículo">
              {n.veiculo_marca} {n.veiculo_modelo}
            </Linha>
            <Linha rotulo="Ano do modelo">{formatarAnoModelo(n.veiculo_ano_modelo)}</Linha>
            <Linha rotulo="Tipo">{TIPOS[n.veiculo_tipo] ?? n.veiculo_tipo}</Linha>
            {n.veiculo_placa && <Linha rotulo="Placa">{n.veiculo_placa}</Linha>}
            <Linha rotulo="Valor FIPE">{formatarCentavos(Number(data.valor_fipe_centavos))}</Linha>
            {n.veiculo_uf && <Linha rotulo="Circula em">{n.veiculo_uf}</Linha>}
          </dl>
        </Secao>

        <Secao numero="02" titulo="Valores">
          <dl>
            <Linha rotulo={`Mensalidade do plano ${plano.nome}`}>{formatarCentavos(plano.mensalidade_original_centavos)}</Linha>
            {adicionais.map((a) => (
              <Linha key={a.id} rotulo={`Adicional: ${a.nome}`}>
                + {formatarCentavos(a.preco_centavos)}
              </Linha>
            ))}
            {plano.cupom_pct !== null && <Linha rotulo="Desconto">{plano.cupom_pct}%</Linha>}
            <Linha rotulo="Mensalidade" forte>
              {formatarCentavos(plano.mensalidade_final_centavos)}
            </Linha>
            <Linha rotulo="Adesão (paga uma vez)" forte>
              {plano.adesao_final_centavos > 0 ? formatarCentavos(plano.adesao_final_centavos) : "Isenta"}
            </Linha>
            <Linha rotulo="Participação em caso de evento">{participacao}</Linha>
          </dl>
        </Secao>

        <Secao numero="03" titulo={`O que o plano cobre · ${plano.qtd_servicos} serviços`}>
          <ul className="grid gap-x-8 text-sm text-marinho-900 sm:grid-cols-2">
            {plano.servicos.map((s) => (
              <li key={s.id} className="border-b border-prata-200 py-2">
                {s.texto}
              </li>
            ))}
          </ul>
        </Secao>

        <Secao numero="04" titulo="Condições">
          <ul className="space-y-2 text-sm text-marinho-800">
            <li>Valores calculados pela {r.tabela_nome}, categoria {r.categoria_nome}.</li>
            <li>A participação é o valor pago pelo associado quando há um evento (batida, roubo ou furto).</li>
            {r.cobra_rastreador && <li>Para esta faixa de valor, a instalação de rastreador é obrigatória.</li>}
            {data.valida_ate && <li>Proposta válida até {dataCurta(data.valida_ate)}.</li>}
          </ul>
        </Secao>

        <footer className="border-t border-prata-200 bg-creme-50 px-6 py-7 sm:px-10 print:bg-white">
          <p className="text-sm text-prata-600">Seu consultor</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-lg font-semibold text-marinho-950">{data.vendedor_nome}</p>
              {data.vendedor_whatsapp && (
                <p className="text-sm text-marinho-800 tabular-nums">{formatarCelular(data.vendedor_whatsapp)}</p>
              )}
            </div>
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-marinho-950 px-5 font-semibold text-white transition hover:bg-marinho-800 print:hidden"
              >
                <IconeWhatsapp className="size-5 text-[#25D366]" />
                Falar com {primeiroNome}
              </a>
            )}
          </div>
          <p className="mt-8 text-xs tracking-[0.2em] text-prata-500 uppercase">AEGIS Seguros · Sempre ao seu lado</p>
        </footer>
      </article>
    </main>
  );
}
