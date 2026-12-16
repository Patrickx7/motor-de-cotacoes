"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export interface EstadoEntrar {
  erro: string | null;
  email: string;
}

export async function entrar(
  _anterior: EstadoEntrar,
  formulario: FormData,
): Promise<EstadoEntrar> {
  const email = String(formulario.get("email") ?? "").trim().toLowerCase();
  const senha = String(formulario.get("senha") ?? "");

  if (!email || !senha) {
    return { erro: "Informe o e-mail e a senha.", email };
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
  // Mensagem única: não revela se o e-mail existe.
  if (error || !data.user) {
    return { erro: "E-mail ou senha incorretos.", email };
  }

  const { data: perfil } = await supabase
    .from("perfis")
    .select("ativo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil?.ativo) {
    await supabase.auth.signOut();
    return { erro: "Seu acesso não está ativo. Fale com o administrador.", email };
  }

  redirect("/");
}

export async function sair() {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/entrar");
}
