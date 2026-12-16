import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { IconeWhatsapp } from "@/components/ui/icone-whatsapp";
import { obterSessao } from "@/lib/auth/sessao";
import { formatarAnoModelo, formatarCelular, formatarCentavos } from "@/lib/formatos";

export const metadata: Metadata = { title: "Negociação" };
export const instant = false;

const ETAPAS: Record<string, string> = {
  novo_lead: "Novo lead",
  cotacao: "Cotação",
  em_negociacao: "Em negociação",
  venda: "Venda",
  perdida: "Perdida",
};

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
      "numero, etapa, cliente_nome, cliente_celular, cliente_email, veiculo_tipo, veiculo_placa, veiculo_marca, veiculo_modelo, veiculo_ano_modelo, veiculo_valor_fipe_centavos, veiculo_codigo_fipe, veiculo_uf, criada_em",
    )
    .eq("id", id)
    .maybeSingle();
  if (!n) notFound();

  const whatsapp = `https://wa.me/55${n.cliente_celular}`;

  return (
    <>
      <CabecalhoDePagina
        etiqueta={`Negociação nº ${n.numero}`}
        titulo={n.cliente_nome}
        descricao={`${ETAPAS[n.etapa] ?? n.etapa} · criada em ${data.format(new Date(n.criada_em))}`}
        acoes={
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${estiloBotao.secundario} gap-2`}>
            <IconeWhatsapp className="size-5 text-[#25D366]" />
            Conversar no WhatsApp
          </a>
        }
      />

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
    </>
  );
}
