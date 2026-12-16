import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Excluir } from "../../formulario";
import { Voltar } from "../../partes";
import { excluirServico } from "../acoes";
import { FormularioDoServico } from "../formulario-do-servico";

export const metadata: Metadata = { title: "Editar serviço" };
export const instant = false;

export default async function PaginaEditarServico({ params }: PageProps<"/configuracao/servicos/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();
  const [{ data: servico }, { data: usos }] = await Promise.all([
    supabase.from("servicos").select("id, nome, tipo").eq("id", id).maybeSingle(),
    supabase.from("plano_servicos").select("plano_id, planos(nome)").eq("servico_id", id),
  ]);
  if (!servico) notFound();
  const planos = [...new Set((usos ?? []).map((u) => (u.planos as unknown as { nome: string } | null)?.nome))].filter(
    Boolean,
  );

  return (
    <div className="max-w-2xl">
      <Voltar href="/configuracao/servicos" rotulo="Serviços" />
      <CabecalhoDePagina
        etiqueta="Configuração · Serviço"
        titulo="Editar serviço"
        descricao={planos.length ? `Está nos planos ${planos.join(", ")}.` : "Ainda não está em nenhum plano."}
      />
      <FormularioDoServico atual={servico} />
      <Excluir
        acao={excluirServico.bind(null, servico.id)}
        oQue="este serviço"
        impedimento={
          planos.length ? "Não dá para excluir: o serviço está em planos. Tire dele nos planos antes." : null
        }
      />
    </div>
  );
}
