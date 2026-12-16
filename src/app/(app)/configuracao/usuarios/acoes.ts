"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { digitosCelular } from "@/lib/formatos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import type { EstadoDoFormulario } from "../estado";
import { estadoComErros, falha, texto } from "../servidor";

// Usuários são criados e alterados pela API de administração do Auth, que
// exige a chave secreta: por isso o cliente admin, sempre depois de exigirAdmin().

const esquemaComum = z.object({
  nome: z.string().trim().min(3, "Escreva o nome completo."),
  whatsapp: z
    .string()
    .transform(digitosCelular)
    .refine((d) => d === "" || d.length === 10 || d.length === 11, "WhatsApp com DDD: 10 ou 11 dígitos."),
  papel: z.enum(["admin", "vendedor"], { error: "Escolha o papel." }),
  base_id: z.string(),
});

const senha = z.string().min(8, "A senha precisa de pelo menos 8 caracteres.");

const esquemaNovo = esquemaComum.extend({
  email: z.email("Escreva um e-mail válido.").transform((e) => e.toLowerCase()),
  senha,
});

const esquemaEdicao = esquemaComum.extend({
  senha: z.union([z.literal(""), senha]),
});

/** O vendedor cota pela base dele: sem base, não consegue criar negociação. */
async function conferirBase(papel: string, baseId: string) {
  if (!baseId) return papel === "vendedor" ? "O vendedor precisa de uma base." : null;
  const { data } = await criarClienteAdmin().from("bases").select("id").eq("id", baseId).maybeSingle();
  return data ? null : "Base não encontrada.";
}

const LISTA = "/configuracao/usuarios";

export async function criarUsuario(_anterior: EstadoDoFormulario, dados: FormData): Promise<EstadoDoFormulario> {
  await exigirAdmin();
  const lido = esquemaNovo.safeParse({
    nome: texto(dados, "nome"),
    email: texto(dados, "email"),
    whatsapp: texto(dados, "whatsapp"),
    papel: texto(dados, "papel"),
    base_id: texto(dados, "base_id"),
    senha: String(dados.get("senha") ?? ""),
  });
  if (!lido.success) return estadoComErros(lido.error);
  const v = lido.data;

  const erroBase = await conferirBase(v.papel, v.base_id);
  if (erroBase) return falha("Confira os campos marcados.", { base_id: erroBase });

  const admin = criarClienteAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email: v.email,
    password: v.senha,
    email_confirm: true,
    user_metadata: { nome: v.nome },
  });
  if (error || !data.user) {
    const repetido = error?.code === "email_exists" || /already/i.test(error?.message ?? "");
    return repetido
      ? falha("Confira os campos marcados.", { email: "Já existe um usuário com esse e-mail." })
      : falha("Não consegui criar o usuário. Tente de novo.");
  }

  const { error: erroPerfil } = await admin.from("perfis").insert({
    id: data.user.id,
    nome: v.nome,
    email: v.email,
    whatsapp: v.whatsapp || null,
    papel: v.papel,
    base_id: v.base_id || null,
  });
  if (erroPerfil) {
    // Sem perfil o usuário não entra: desfaz o cadastro no Auth.
    await admin.auth.admin.deleteUser(data.user.id);
    return falha("Não consegui salvar o perfil do usuário. Tente de novo.");
  }

  revalidatePath(LISTA);
  redirect(LISTA);
}

export async function salvarUsuario(
  id: string,
  _anterior: EstadoDoFormulario,
  dados: FormData,
): Promise<EstadoDoFormulario> {
  const { perfil } = await exigirAdmin();
  const lido = esquemaEdicao.safeParse({
    nome: texto(dados, "nome"),
    whatsapp: texto(dados, "whatsapp"),
    papel: texto(dados, "papel"),
    base_id: texto(dados, "base_id"),
    senha: String(dados.get("senha") ?? ""),
  });
  if (!lido.success) return estadoComErros(lido.error);
  const v = lido.data;
  const ativo = dados.get("ativo") === "sim";

  if (id === perfil.id && (v.papel !== "admin" || !ativo)) {
    return falha("Você não pode tirar o seu próprio acesso. Peça a outro administrador.");
  }
  const erroBase = await conferirBase(v.papel, v.base_id);
  if (erroBase) return falha("Confira os campos marcados.", { base_id: erroBase });

  const admin = criarClienteAdmin();
  const { data: atualizado, error } = await admin
    .from("perfis")
    .update({ nome: v.nome, whatsapp: v.whatsapp || null, papel: v.papel, base_id: v.base_id || null, ativo })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !atualizado) return falha("Não consegui salvar. Tente de novo.");

  // Inativo também fica barrado no próprio Auth (não consegue nem entrar).
  const { error: erroAuth } = await admin.auth.admin.updateUserById(id, {
    ...(v.senha ? { password: v.senha } : {}),
    ban_duration: ativo ? "none" : "876000h",
  });
  if (erroAuth) return falha("Os dados foram salvos, mas não consegui atualizar o acesso. Tente de novo.");

  revalidatePath(LISTA);
  redirect(LISTA);
}
