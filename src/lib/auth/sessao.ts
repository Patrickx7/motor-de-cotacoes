import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type Papel = "admin" | "vendedor";

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  whatsapp: string | null;
  papel: Papel;
  base_id: string | null;
  ativo: boolean;
}

/**
 * Confere no servidor quem está logado e devolve o perfil.
 * Sem sessão, ou com perfil inexistente ou inativo, manda para /entrar.
 * Use em toda página e ação protegida (o proxy sozinho não basta).
 */
export const obterSessao = cache(async () => {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/entrar");

  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, nome, email, whatsapp, papel, base_id, ativo")
    .eq("id", data.user.id)
    .maybeSingle<Perfil>();

  if (!perfil || !perfil.ativo) {
    await supabase.auth.signOut();
    redirect("/entrar?motivo=sem-acesso");
  }

  return { supabase, usuario: data.user, perfil };
});

/** Só administrador: os outros voltam para o início. */
export async function exigirAdmin() {
  const sessao = await obterSessao();
  if (sessao.perfil.papel !== "admin") redirect("/");
  return sessao;
}
