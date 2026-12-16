import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Linha, Lista, Marca } from "../partes";

export const metadata: Metadata = { title: "Usuários" };
export const instant = false;

export default async function PaginaUsuarios() {
  const { supabase, perfil } = await exigirAdmin();
  const [{ data: usuarios, error }, { data: bases }] = await Promise.all([
    supabase.from("perfis").select("id, nome, email, papel, base_id, ativo").order("ativo", { ascending: false }).order("nome"),
    supabase.from("bases").select("id, nome"),
  ]);
  const nomeDaBase = new Map((bases ?? []).map((b) => [b.id, b.nome]));

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Usuários"
        descricao="Quem entra no sistema, com o papel e a base de cada um."
        acoes={
          <Link href="/configuracao/usuarios/novo" className={estiloBotao.primario}>
            Novo usuário
          </Link>
        }
      />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar os usuários. Atualize a página.
        </p>
      ) : (
        <Lista vazio="Nenhum usuário.">
          {(usuarios ?? []).map((u) => (
            <Linha
              key={u.id}
              href={`/configuracao/usuarios/${u.id}`}
              titulo={u.nome}
              marca={
                <>
                  {u.id === perfil.id && <Marca>Você</Marca>}
                  {!u.ativo && <Marca tom="apagado">Inativo</Marca>}
                </>
              }
              detalhe={[u.email, u.base_id ? nomeDaBase.get(u.base_id) : "Sem base"].join(" · ")}
              lado={u.papel === "admin" ? "Administrador" : "Vendedor"}
            />
          ))}
        </Lista>
      )}
    </>
  );
}
