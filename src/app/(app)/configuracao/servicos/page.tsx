import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { NOME_DO_TIPO_DE_SERVICO } from "@/lib/configuracao";
import { Abas, GRUPOS, Linha, Lista } from "../partes";

export const metadata: Metadata = { title: "Serviços" };
export const instant = false;

const GRUPOS_DE_TIPO = [
  { tipo: "beneficio", titulo: "Benefícios" },
  { tipo: "assistencia", titulo: "Assistências" },
];

export default async function PaginaServicos() {
  const { supabase } = await exigirAdmin();
  const [{ data: servicos, error }, { data: usos }] = await Promise.all([
    supabase.from("servicos").select("id, nome, tipo").order("nome"),
    supabase.from("plano_servicos").select("servico_id, plano_id"),
  ]);
  const planosDoServico = new Map<string, Set<string>>();
  for (const u of usos ?? []) {
    if (!planosDoServico.has(u.servico_id)) planosDoServico.set(u.servico_id, new Set());
    planosDoServico.get(u.servico_id)!.add(u.plano_id);
  }
  const outros = (servicos ?? []).filter((s) => !s.tipo || !(s.tipo in NOME_DO_TIPO_DE_SERVICO));

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Planos e serviços"
        descricao="Os serviços são as coberturas e assistências que os planos incluem."
        acoes={
          <Link href="/configuracao/servicos/novo" className={estiloBotao.primario}>
            Novo serviço
          </Link>
        }
      />
      <Abas abas={GRUPOS.produtos} atual="/configuracao/servicos" />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar os serviços. Atualize a página.
        </p>
      ) : (
        <div className="space-y-10">
          {[...GRUPOS_DE_TIPO, ...(outros.length ? [{ tipo: "", titulo: "Sem tipo" }] : [])].map((g) => {
            const doGrupo = g.tipo ? (servicos ?? []).filter((s) => s.tipo === g.tipo) : outros;
            return (
              <section key={g.titulo}>
                <h2 className="mb-2 text-sm font-semibold text-marinho-800">
                  {g.titulo} <span className="font-normal text-prata-500">· {doGrupo.length}</span>
                </h2>
                <Lista vazio="Nenhum serviço deste tipo.">
                  {doGrupo.map((s) => {
                    const planos = planosDoServico.get(s.id)?.size ?? 0;
                    return (
                      <Linha
                        key={s.id}
                        href={`/configuracao/servicos/${s.id}`}
                        titulo={<span className="font-medium">{s.nome}</span>}
                        lado={planos ? `${planos} ${planos === 1 ? "plano" : "planos"}` : "Em nenhum plano"}
                      />
                    );
                  })}
                </Lista>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
