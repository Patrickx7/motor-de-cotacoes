import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { CampoSelecao, Formulario } from "../../formulario";
import { Voltar } from "../../partes";
import { criarTabela } from "../acoes";
import { CamposDaTabela } from "../campos";

export const metadata: Metadata = { title: "Nova tabela de preço" };
export const instant = false;

export default async function PaginaNovaTabela() {
  const { supabase } = await exigirAdmin();
  const [{ data: regionais }, { data: tabelas }, { data: listas }] = await Promise.all([
    supabase.from("regionais").select("id, nome").order("nome"),
    supabase.from("tabelas").select("id, nome, regional_id").order("vigente_de", { ascending: false }),
    supabase.from("listas_de_veiculos").select("id").order("id"),
  ]);
  const nomeDaRegional = new Map((regionais ?? []).map((r) => [r.id, r.nome]));

  return (
    <div className="max-w-3xl">
      <Voltar href="/configuracao/tabelas" rotulo="Tabelas de preço" />
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Nova tabela de preço"
        descricao="Para um reajuste, copie as faixas da tabela atual e mude só os valores."
      />
      <Formulario acao={criarTabela} rotulo="Criar tabela" cancelar="/configuracao/tabelas">
        <div className="grid gap-5 sm:grid-cols-2">
          <CampoSelecao
            nome="regional"
            rotulo="Regional"
            vazio="Escolha…"
            opcoes={(regionais ?? []).map((r) => ({ valor: r.id, rotulo: r.nome }))}
          />
          <CampoSelecao
            nome="copiar_de"
            rotulo="Copiar faixas de"
            opcional
            vazio="Não copiar (começar sem faixas)"
            opcoes={(tabelas ?? []).map((t) => ({
              valor: t.id,
              rotulo: `${t.nome} · ${nomeDaRegional.get(t.regional_id) ?? t.regional_id}`,
            }))}
          />
        </div>
        <CamposDaTabela listas={(listas ?? []).map((l) => l.id)} />
      </Formulario>
    </div>
  );
}
