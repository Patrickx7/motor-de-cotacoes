import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Excluir } from "../../formulario";
import { Voltar } from "../../partes";
import { excluirAdicional } from "../acoes";
import { FormularioDoAdicional } from "../formulario-do-adicional";

export const metadata: Metadata = { title: "Editar adicional" };
export const instant = false;

export default async function PaginaEditarAdicional({ params }: PageProps<"/configuracao/adicionais/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();
  const [{ data: todos }, { data: usos }] = await Promise.all([
    supabase.from("adicionais").select("id, nome, preco_centavos, conflita_com").order("nome"),
    supabase.from("plano_adicionais").select("plano_id, planos(nome)").eq("adicional_id", id),
  ]);
  const atual = todos?.find((a) => a.id === id);
  if (!atual) notFound();
  const planos = [...new Set((usos ?? []).map((u) => (u.planos as unknown as { nome: string } | null)?.nome))].filter(
    Boolean,
  );

  return (
    <div className="max-w-2xl">
      <Voltar href="/configuracao/adicionais" rotulo="Adicionais" />
      <CabecalhoDePagina
        etiqueta="Configuração · Adicional"
        titulo={atual.nome}
        descricao={planos.length ? `Oferecido nos planos ${planos.join(", ")}.` : "Ainda não é oferecido em nenhum plano."}
      />
      <FormularioDoAdicional todos={todos ?? []} atual={atual} />
      <Excluir
        acao={excluirAdicional.bind(null, atual.id)}
        oQue="este adicional"
        impedimento={planos.length ? "Não dá para excluir: o adicional é oferecido em planos. Tire dele nos planos antes." : null}
      />
    </div>
  );
}
