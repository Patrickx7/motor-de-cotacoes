import type { Metadata } from "next";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { exigirAdmin } from "@/lib/auth/sessao";
import { CampoTexto, Formulario } from "../../formulario";
import { Voltar } from "../../partes";
import { criarUsuario } from "../acoes";
import { CamposDoUsuario } from "../campos";

export const metadata: Metadata = { title: "Novo usuário" };
export const instant = false;

export default async function PaginaNovoUsuario() {
  const { supabase } = await exigirAdmin();
  const { data: bases } = await supabase.from("bases").select("id, nome").order("nome");

  return (
    <div className="max-w-2xl">
      <Voltar href="/configuracao/usuarios" rotulo="Usuários" />
      <CabecalhoDePagina
        etiqueta="Configuração"
        titulo="Novo usuário"
        descricao="A pessoa entra com o e-mail e a senha inicial. Passe a senha a ela por um canal seguro."
      />
      <Formulario acao={criarUsuario} rotulo="Criar usuário" cancelar="/configuracao/usuarios">
        <div className="grid gap-5 sm:grid-cols-2">
          <CampoTexto nome="email" rotulo="E-mail" tipo="email" inputMode="email" autoComplete="off" />
          <CampoTexto
            nome="senha"
            rotulo="Senha inicial"
            tipo="password"
            autoComplete="new-password"
            dica="Pelo menos 8 caracteres."
          />
        </div>
        <CamposDoUsuario bases={bases ?? []} />
      </Formulario>
    </div>
  );
}
