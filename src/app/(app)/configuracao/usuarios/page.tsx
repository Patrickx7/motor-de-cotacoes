import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { estiloBotao } from "@/components/ui/estilos";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Abas, Linha, Lista, Marca } from "../partes";

export const metadata: Metadata = { title: "Usuários" };
export const instant = false;

const CAMINHO = "/configuracao/usuarios";

interface Usuario {
  id: string;
  nome: string;
  email: string;
  papel: "admin" | "vendedor";
  base_id: string | null;
  ativo: boolean;
}

export default async function PaginaUsuarios({ searchParams }: PageProps<"/configuracao/usuarios">) {
  const { papel } = await searchParams;
  const verVendedores = papel === "vendedor";
  const { supabase, perfil } = await exigirAdmin();
  const [{ data, error }, { data: bases }] = await Promise.all([
    supabase
      .from("perfis")
      .select("id, nome, email, papel, base_id, ativo")
      .order("ativo", { ascending: false })
      .order("nome")
      .returns<Usuario[]>(),
    supabase.from("bases").select("id, nome").order("nome"),
  ]);
  const usuarios = data ?? [];
  const admins = usuarios.filter((u) => u.papel === "admin");
  const vendedores = usuarios.filter((u) => u.papel === "vendedor");
  const nomeDaBase = new Map((bases ?? []).map((b) => [b.id, b.nome]));

  const linha = (u: Usuario, mostrarBase: boolean) => (
    <Linha
      key={u.id}
      href={`${CAMINHO}/${u.id}`}
      titulo={u.nome}
      marca={
        <>
          {u.id === perfil.id && <Marca>Você</Marca>}
          {!u.ativo && <Marca tom="apagado">Inativo</Marca>}
        </>
      }
      detalhe={mostrarBase ? [u.email, u.base_id ? nomeDaBase.get(u.base_id) : "Sem base"].join(" · ") : u.email}
    />
  );

  // Vendedores agrupados pela base, na ordem das bases; quem não tem base vai por último.
  const grupos = [
    ...(bases ?? []).map((b) => ({ id: b.id, nome: b.nome })),
    { id: null, nome: "Sem base" },
  ]
    .map((g) => ({ ...g, usuarios: vendedores.filter((u) => u.base_id === g.id) }))
    .filter((g) => g.usuarios.length > 0);

  return (
    <>
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Usuários"
        descricao="Quem entra no sistema, com o papel e a base de cada um."
        acoes={
          <Link href={`${CAMINHO}/novo`} className={estiloBotao.primario}>
            Novo usuário
          </Link>
        }
      />
      <Abas
        abas={[
          { href: CAMINHO, rotulo: "Administradores", quantidade: admins.length },
          { href: `${CAMINHO}?papel=vendedor`, rotulo: "Vendedores", quantidade: vendedores.length },
        ]}
        atual={verVendedores ? `${CAMINHO}?papel=vendedor` : CAMINHO}
      />
      {error ? (
        <p role="alert" className="text-red-700">
          Não consegui carregar os usuários. Atualize a página.
        </p>
      ) : !verVendedores ? (
        <Lista vazio="Nenhum administrador.">{admins.map((u) => linha(u, true))}</Lista>
      ) : grupos.length === 0 ? (
        <Lista vazio="Nenhum vendedor cadastrado.">{[]}</Lista>
      ) : (
        <div className="space-y-10">
          {grupos.map((g) => (
            <section key={g.id ?? "sem-base"}>
              <h2 className="mb-2 text-sm font-semibold text-marinho-800">
                {g.nome} <span className="font-normal text-prata-500">· {g.usuarios.length}</span>
              </h2>
              <Lista vazio="">{g.usuarios.map((u) => linha(u, false))}</Lista>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
