import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { formatarCentavos } from "@/lib/formatos";
import { Abas, GRUPOS, Linha, Lista } from "../partes";

export const metadata: Metadata = { title: "Adicionais" };
export const instant = false;

export default async function PaginaAdicionais() {
  const { supabase } = await exigirAdmin();
  const [{ data: adicionais, error }, { data: usos }] = await Promise.all([
    supabase.from("adicionais").select("id, nome, preco_centavos, conflita_com").order("nome"),
    supabase.from("plano_adicionais").select("adicional_id, plano_id"),
  ]);
  const nome = new Map((adicionais ?? []).map((a) => [a.id, a.nome]));
  const planos = (id: string) => new Set((usos ?? []).filter((u) => u.adicional_id === id).map((u) => u.plano_id)).size;

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Planos e serviços"
        descricao="Os adicionais são o que o cliente pode somar ao plano, com preço por mês."
        acoes={
          <Link href="/configuracao/adicionais/novo" className={estiloBotao.primario}>
            Novo adicional
          </Link>
        }
      />
      <Abas abas={GRUPOS.produtos} atual="/configuracao/adicionais" />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar os adicionais. Atualize a página.
        </p>
      ) : (
        <Lista vazio="Nenhum adicional cadastrado.">
          {(adicionais ?? []).map((a) => {
            const n = planos(a.id);
            return (
              <Linha
                key={a.id}
                href={`/configuracao/adicionais/${a.id}`}
                titulo={a.nome}
                detalhe={[
                  n ? `Em ${n} ${n === 1 ? "plano" : "planos"}` : "Em nenhum plano",
                  a.conflita_com.length
                    ? `não vai junto com ${a.conflita_com.map((c: string) => nome.get(c) ?? c).join(", ")}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                lado={`${formatarCentavos(a.preco_centavos)}/mês`}
              />
            );
          })}
        </Lista>
      )}
    </>
  );
}
