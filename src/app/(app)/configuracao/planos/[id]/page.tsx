import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Excluir } from "../../formulario";
import { Bloco, Voltar } from "../../partes";
import { excluirPlano, type Composicao } from "../acoes";
import { EditorDaComposicao } from "../composicao";
import { FormularioDoPlano } from "../formulario-do-plano";

export const metadata: Metadata = { title: "Editar plano" };
export const instant = false;

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem;

export default async function PaginaEditarPlano({ params, searchParams }: PageProps<"/configuracao/planos/[id]">) {
  const { id } = await params;
  const { regional: pedida } = await searchParams;
  const { supabase } = await exigirAdmin();

  const [{ data: plano }, { data: regionais }, { data: servicos }, { data: adicionais }, { count: mensalidades }] =
    await Promise.all([
      supabase
        .from("planos")
        .select(
          `id, nome, descricao, tipo_veiculo, ordem, plano_regionais(regional_id),
           plano_servicos(regional_id, servico_id, detalhe, ordem),
           plano_adicionais(regional_id, adicional_id, preco_centavos, ordem)`,
        )
        .eq("id", id)
        .maybeSingle(),
      supabase.from("regionais").select("id, nome, regional_ufs(uf)").order("nome"),
      supabase.from("servicos").select("id, nome").order("nome"),
      supabase.from("adicionais").select("id, nome, preco_centavos").order("nome"),
      supabase.from("faixa_mensalidades").select("plano_id", { count: "exact", head: true }).eq("plano_id", id),
    ]);
  if (!plano) notFound();

  const atendidas = (regionais ?? []).filter((r) => plano.plano_regionais.some((x) => x.regional_id === r.id));
  const regional = atendidas.find((r) => r.id === pedida) ?? atendidas[0];

  const composicaoDe = (regionalId: string): Composicao => ({
    servicos: plano.plano_servicos
      .filter((s) => s.regional_id === regionalId)
      .sort(porOrdem)
      .map((s) => ({ servico: s.servico_id, detalhe: s.detalhe })),
    adicionais: plano.plano_adicionais
      .filter((a) => a.regional_id === regionalId)
      .sort(porOrdem)
      .map((a) => ({ adicional: a.adicional_id, preco_centavos: a.preco_centavos })),
  });

  return (
    <div className="max-w-4xl">
      <Voltar href="/configuracao/planos" rotulo="Planos" />
      <CabecalhoDePagina etiqueta="Configuração · Plano" titulo={plano.nome} descricao={plano.descricao} />

      <Bloco titulo="Dados do plano">
        <FormularioDoPlano
          regionais={regionais ?? []}
          atual={{ ...plano, regionais: plano.plano_regionais.map((r) => r.regional_id) }}
        />
      </Bloco>

      <Bloco
        titulo="O que o plano inclui"
        descricao="Cada regional tem a sua composição: os serviços que aparecem na cotação e na proposta, e os adicionais que o cliente pode somar."
      >
        {!regional ? (
          <p className="text-sm text-prata-600">Marque ao menos uma regional nos dados do plano para montar a composição.</p>
        ) : (
          <>
            <nav aria-label="Regional" className="mb-6 flex flex-wrap gap-2">
              {atendidas.map((r) => {
                const ativa = r.id === regional.id;
                const vazia = !plano.plano_servicos.some((s) => s.regional_id === r.id);
                return (
                  <Link
                    key={r.id}
                    href={`/configuracao/planos/${plano.id}?regional=${r.id}`}
                    scroll={false}
                    aria-current={ativa ? "page" : undefined}
                    className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                      ativa
                        ? "border-marinho-950 bg-marinho-950 font-medium text-white"
                        : "border-areia-300 bg-white text-marinho-800 hover:border-marinho-400"
                    }`}
                  >
                    {r.nome}
                    {vazia && <span className={ativa ? "text-marinho-300" : "text-prata-500"}> · vazia</span>}
                  </Link>
                );
              })}
            </nav>
            <EditorDaComposicao
              key={regional.id}
              plano={plano.id}
              regional={regional.id}
              servicos={servicos ?? []}
              adicionais={adicionais ?? []}
              composicao={composicaoDe(regional.id)}
              outras={atendidas
                .filter((r) => r.id !== regional.id && plano.plano_servicos.some((s) => s.regional_id === r.id))
                .map((r) => ({ regional: r.id, nome: r.nome, composicao: composicaoDe(r.id) }))}
            />
          </>
        )}
      </Bloco>

      <Excluir
        acao={excluirPlano.bind(null, plano.id)}
        oQue="este plano"
        impedimento={
          mensalidades
            ? `Não dá para excluir: o plano tem mensalidade em ${mensalidades} ${mensalidades === 1 ? "faixa" : "faixas"} das tabelas de preço.`
            : null
        }
      />
    </div>
  );
}
