import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { Caixa, CampoTexto, Formulario } from "../../formulario";
import { Voltar } from "../../partes";
import { salvarUsuario } from "../acoes";
import { CamposDoUsuario } from "../campos";

export const metadata: Metadata = { title: "Editar usuário" };
export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PaginaEditarUsuario({ params }: PageProps<"/configuracao/usuarios/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { supabase, perfil } = await exigirAdmin();
  const [{ data: usuario }, { data: bases }] = await Promise.all([
    supabase.from("perfis").select("id, nome, email, whatsapp, papel, base_id, ativo").eq("id", id).maybeSingle(),
    supabase.from("bases").select("id, nome").order("nome"),
  ]);
  if (!usuario) notFound();
  const voce = usuario.id === perfil.id;

  return (
    <div className="max-w-2xl">
      <Voltar href="/configuracao/usuarios" rotulo="Usuários" />
      <CabecalhoDePagina etiqueta="Configuração · Usuário" titulo={usuario.nome} descricao={usuario.email} />
      <Formulario acao={salvarUsuario.bind(null, usuario.id)} cancelar="/configuracao/usuarios">
        <CamposDoUsuario bases={bases ?? []} atual={usuario} />
        <CampoTexto
          nome="senha"
          rotulo="Nova senha"
          tipo="password"
          autoComplete="new-password"
          opcional
          dica="Deixe em branco para manter a senha atual."
          className="sm:max-w-xs"
        />
        {voce ? (
          <p className="text-sm text-prata-600">
            Este é o seu usuário: o papel de administrador e o acesso não podem ser tirados por você mesmo.
          </p>
        ) : (
          <Caixa
            nome="ativo"
            rotulo="Usuário ativo"
            marcado={usuario.ativo}
            dica="Desmarque para bloquear o acesso. As negociações e cotações dele continuam no sistema."
          />
        )}
        {voce && <input type="hidden" name="ativo" value="sim" />}
      </Formulario>
    </div>
  );
}
