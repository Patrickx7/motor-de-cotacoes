import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { hojeEmSaoPaulo } from "@/lib/cotacao/servidor";
import { Excluir, Formulario } from "../../formulario";
import { Bloco, Marca, Voltar } from "../../partes";
import { excluirTabela, salvarTabela } from "../acoes";
import { CamposDaTabela } from "../campos";
import { EditorDeFaixas, type FaixaGravada } from "../faixas";
import { NOME_DA_SITUACAO, situacoesDasTabelas, textoDaVigencia } from "../situacao";

export const metadata: Metadata = { title: "Editar tabela de preço" };
export const instant = false;

// Ordem das abas: as categorias de carro primeiro, depois moto e caminhão.
const ORDEM_DAS_CATEGORIAS = ["carro", "importado", "caminhonete_especial", "van", "moto", "caminhao"];
const ordemDaCategoria = (id: string) => {
  const i = ORDEM_DAS_CATEGORIAS.indexOf(id);
  return i === -1 ? ORDEM_DAS_CATEGORIAS.length : i;
};

export default async function PaginaEditarTabela({ params, searchParams }: PageProps<"/configuracao/tabelas/[id]">) {
  const { id } = await params;
  const { categoria: pedida } = await searchParams;
  const { supabase } = await exigirAdmin();

  const [{ data: tabela }, { data: todas }, { data: categorias }, { data: planos }, { data: listas }] =
    await Promise.all([
      supabase
        .from("tabelas")
        .select(
          `id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_de_veiculos,
           regionais(nome),
           faixas(categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo,
             participacao_centavos, participacao_bps, cobra_rastreador, faixa_mensalidades(plano_id, mensalidade_centavos))`,
        )
        .eq("id", id)
        .maybeSingle(),
      supabase.from("tabelas").select("id, regional_id, vigente_de, vigente_ate"),
      supabase.from("categorias").select("id, nome, tipo_veiculo"),
      supabase.from("planos").select("id, nome, tipo_veiculo, ordem").order("ordem"),
      supabase.from("listas_de_veiculos").select("id").order("id"),
    ]);
  if (!tabela) notFound();

  const situacao = situacoesDasTabelas(todas ?? [], hojeEmSaoPaulo()).get(tabela.id) ?? "encerrada";
  const regional = (tabela.regionais as unknown as { nome: string } | null)?.nome ?? tabela.regional_id;
  const cats = [...(categorias ?? [])].sort(
    (a, b) => ordemDaCategoria(a.id) - ordemDaCategoria(b.id) || a.nome.localeCompare(b.nome),
  );
  const categoria = cats.find((c) => c.id === pedida) ?? cats[0];
  const contagem = (c: string) => tabela.faixas.filter((f) => f.categoria_id === c).length;

  const faixasDaCategoria: FaixaGravada[] = categoria
    ? tabela.faixas
        .filter((f) => f.categoria_id === categoria.id)
        .map((f) => ({
          fipe_de_centavos: Number(f.fipe_de_centavos),
          fipe_ate_centavos: Number(f.fipe_ate_centavos),
          adesao_centavos: f.adesao_centavos,
          participacao_tipo: f.participacao_tipo as FaixaGravada["participacao_tipo"],
          participacao_centavos: f.participacao_centavos,
          participacao_bps: f.participacao_bps,
          cobra_rastreador: f.cobra_rastreador,
          mensalidades: Object.fromEntries(f.faixa_mensalidades.map((m) => [m.plano_id, m.mensalidade_centavos])),
        }))
        .sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos)
    : [];
  // Planos do tipo de veículo da categoria (ou de qualquer veículo), mais os que já têm valor nela.
  const planosDaCategoria = (planos ?? []).filter(
    (p) =>
      !p.tipo_veiculo ||
      p.tipo_veiculo === categoria?.tipo_veiculo ||
      faixasDaCategoria.some((f) => p.id in f.mensalidades),
  );

  return (
    <div>
      <Voltar href="/configuracao/tabelas" rotulo="Tabelas de preço" />
      <CabecalhoDePagina
        etiqueta={`Configuração · Tabela de preço · ${regional}`}
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            {tabela.nome}
            <Marca tom={situacao === "vigente" ? "ok" : "apagado"}>{NOME_DA_SITUACAO[situacao]}</Marca>
          </span>
        }
        descricao={`Vigência ${textoDaVigencia(tabela)}.`}
      />

      <Bloco titulo="Dados da tabela">
        <div className="max-w-3xl">
          <Formulario acao={salvarTabela.bind(null, tabela.id)} rotulo="Salvar dados da tabela">
            <CamposDaTabela listas={(listas ?? []).map((l) => l.id)} atual={tabela} />
          </Formulario>
        </div>
      </Bloco>

      <Bloco
        titulo="Faixas por categoria"
        descricao="O valor FIPE do veículo cai numa faixa da categoria dele; a faixa dá a adesão, a participação e a mensalidade de cada plano."
      >
        <nav aria-label="Categoria" className="mb-6 flex flex-wrap gap-2">
          {cats.map((c) => {
            const ativa = c.id === categoria?.id;
            const n = contagem(c.id);
            return (
              <Link
                key={c.id}
                href={`/configuracao/tabelas/${tabela.id}?categoria=${c.id}`}
                scroll={false}
                aria-current={ativa ? "page" : undefined}
                className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                  ativa
                    ? "border-marinho-950 bg-marinho-950 font-medium text-white"
                    : "border-areia-300 bg-white text-marinho-800 hover:border-marinho-400"
                }`}
              >
                {c.nome} <span className={ativa ? "text-marinho-300" : "text-prata-500"}>· {n}</span>
              </Link>
            );
          })}
        </nav>
        {categoria && (
          <EditorDeFaixas
            key={categoria.id}
            tabela={tabela.id}
            categoria={categoria.id}
            planos={planosDaCategoria}
            faixas={faixasDaCategoria}
          />
        )}
      </Bloco>

      <div className="max-w-3xl">
        <Excluir
          acao={excluirTabela.bind(null, tabela.id)}
          oQue="esta tabela e todas as faixas dela"
          impedimento={
            situacao === "vigente"
              ? "Não dá para excluir a tabela vigente: a regional ficaria sem preço. Crie a nova tabela antes."
              : null
          }
        />
      </div>
    </div>
  );
}
