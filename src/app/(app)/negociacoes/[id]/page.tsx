import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao, estiloEtiqueta } from "@/components/ui/estilos";
import { cotarNegociacao, SEM_AJUSTES } from "@/lib/cotacao/servidor";
import { Cotador } from "./cotador";
import { EtapaDoFunil } from "./etapa";
import { etapaEncerrada, nomeDaEtapa, type Etapa } from "@/lib/funil";
import { IconeWhatsapp } from "@/components/ui/icone-whatsapp";
import { obterSessao } from "@/lib/auth/sessao";
import { formatarAnoModelo, formatarCelular, formatarCentavos } from "@/lib/formatos";

export const metadata: Metadata = { title: "Negociação" };
export const instant = false;

const TIPOS: Record<string, string> = { carro: "Carro", moto: "Moto", caminhao: "Caminhão" };

const data = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function Item({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-prata-200 py-3 last:border-0">
      <dt className="text-sm text-prata-600">{rotulo}</dt>
      <dd className="text-marinho-950">{children}</dd>
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold tracking-[0.2em] text-marinho-700 uppercase">{titulo}</h2>
      <dl>{children}</dl>
    </section>
  );
}

export default async function PaginaNegociacao({ params }: PageProps<"/negociacoes/[id]">) {
  const { id } = await params;
  const { supabase } = await obterSessao();

  // RLS: o vendedor só enxerga as próprias negociações (o admin vê todas).
  const { data: n } = await supabase
    .from("negociacoes")
    .select(
      "numero, etapa, motivo_perda, cliente_nome, cliente_celular, cliente_email, veiculo_tipo, veiculo_placa, veiculo_marca, veiculo_modelo, veiculo_ano_modelo, veiculo_valor_fipe_centavos, veiculo_codigo_fipe, veiculo_uf, criada_em",
    )
    .eq("id", id)
    .maybeSingle();
  if (!n) notFound();

  const whatsapp = `https://wa.me/55${n.cliente_celular}`;

  const [cotada, { data: cotacoes }] = await Promise.all([
    cotarNegociacao(supabase, id, SEM_AJUSTES),
    supabase
      .from("cotacoes")
      .select("id, numero, criada_em, status, motivo, plano_escolhido, mensalidade_escolhida_centavos, valida_ate, token_publico, resultado")
      .eq("negociacao_id", id)
      .order("numero", { ascending: false }),
  ]);

  return (
    <>
      <CabecalhoDePagina
        etiqueta={`Negociação nº ${n.numero}`}
        titulo={n.cliente_nome}
        descricao={`${nomeDaEtapa(n.etapa)} · criada em ${data.format(new Date(n.criada_em))}`}
        acoes={
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${estiloBotao.secundario} gap-2`}>
            <IconeWhatsapp className="size-5 text-[#25D366]" />
            Conversar no WhatsApp
          </a>
        }
      />

      <EtapaDoFunil negociacaoId={id} etapa={n.etapa as Etapa} motivoPerda={n.motivo_perda} />

      <div className="grid gap-10 lg:grid-cols-2">
        <Bloco titulo="Cliente">
          <Item rotulo="Celular">{formatarCelular(n.cliente_celular)}</Item>
          <Item rotulo="E-mail">{n.cliente_email ?? "—"}</Item>
        </Bloco>

        <Bloco titulo="Veículo">
          <Item rotulo="Tipo">{TIPOS[n.veiculo_tipo] ?? n.veiculo_tipo}</Item>
          <Item rotulo="Marca">{n.veiculo_marca}</Item>
          <Item rotulo="Modelo">{n.veiculo_modelo}</Item>
          <Item rotulo="Ano do modelo">{formatarAnoModelo(n.veiculo_ano_modelo)}</Item>
          <Item rotulo="Valor FIPE">
            <span className="tabular-nums">{formatarCentavos(Number(n.veiculo_valor_fipe_centavos))}</span>
            {n.veiculo_codigo_fipe && (
              <span className="ml-2 text-sm text-prata-500">código {n.veiculo_codigo_fipe}</span>
            )}
          </Item>
          <Item rotulo="Placa">{n.veiculo_placa ?? "Sem placa"}</Item>
          <Item rotulo="Circula em">{n.veiculo_uf}</Item>
        </Bloco>
      </div>

      <section className="mt-14">
        <p className={estiloEtiqueta}>Cotação</p>
        <h2 className="mt-2 mb-6 text-2xl font-semibold tracking-[-0.03em] text-marinho-950">
          Planos para este veículo
        </h2>
        {etapaEncerrada(n.etapa) ? (
          <p className="border-l-2 border-prata-300 bg-white px-5 py-4 text-marinho-800">
            Negociação encerrada como <strong className="font-semibold">{nomeDaEtapa(n.etapa)}</strong>. Para cotar de
            novo, volte a etapa no funil.
          </p>
        ) : cotada ? (
          <Cotador
            negociacaoId={id}
            inicial={cotada.resultado}
            foraRegistrada={(() => {
              const fora = cotacoes?.find((c) => c.status === "fora_da_tabela");
              return fora ? { numero: fora.numero, em: data.format(new Date(fora.criada_em)) } : null;
            })()}
          />
        ) : (
          <p className="text-prata-600">Não consegui cotar esta negociação.</p>
        )}
      </section>

      {cotacoes && cotacoes.length > 0 && (
        <section className="mt-14">
          <p className={estiloEtiqueta}>Histórico</p>
          <h2 className="mt-2 mb-4 text-2xl font-semibold tracking-[-0.03em] text-marinho-950">Cotações geradas</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-prata-300 text-prata-600">
                <tr>
                  <th className="py-2 pr-4 font-medium">Nº</th>
                  <th className="py-2 pr-4 font-medium">Gerada em</th>
                  <th className="py-2 pr-4 font-medium">Plano</th>
                  <th className="py-2 pr-4 text-right font-medium">Mensalidade</th>
                  <th className="py-2 pr-4 font-medium">Válida até</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">Proposta</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cotacoes.map((c) => {
                  const nomePlano =
                    (c.resultado as { planos?: { plano: string; nome: string }[] }).planos?.find(
                      (p) => p.plano === c.plano_escolhido,
                    )?.nome ?? null;
                  return (
                    <tr key={c.id} className="border-b border-prata-200">
                      <td className="py-3 pr-4 tabular-nums">{c.numero}</td>
                      <td className="py-3 pr-4 tabular-nums">{data.format(new Date(c.criada_em))}</td>
                      <td className="py-3 pr-4">
                        {c.status === "ok" ? nomePlano : <span className="text-prata-600">Fora da tabela</span>}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums">
                        {c.mensalidade_escolhida_centavos !== null
                          ? formatarCentavos(c.mensalidade_escolhida_centavos)
                          : "—"}
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        {c.valida_ate ? String(c.valida_ate).split("-").reverse().join("/") : "—"}
                      </td>
                      <td className="py-3 text-right">
                        {c.status === "ok" && (
                          <a
                            href={`/proposta/${c.token_publico}`}
                            target="_blank"
                            rel="noopener"
                            className={estiloBotao.discreto}
                          >
                            Abrir proposta
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
