// Cria os usuários de teste (um por perfil) no Supabase Auth, com o perfil
// na tabela perfis. As senhas são geradas aqui e gravadas em
// acessos-de-teste.local.md, que fica fora do Git (repositório é público).
//
// Uso: npm run db:usuarios               (cria quem não existe)
//      npm run db:usuarios -- --nova-senha (gera senha nova para todos)

import { randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const raiz = (caminho: string) => fileURLToPath(new URL(`../${caminho}`, import.meta.url));
process.loadEnvFile(raiz(".env.local"));

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// WhatsApp fictício (só dígitos, com DDD): aparece na proposta como contato do consultor.
const USUARIOS = [
  { email: "admin@aegis.test", nome: "Ana Administradora", papel: "admin", base_id: "ligados-internos", whatsapp: "11999990001" },
  { email: "vendedor@aegis.test", nome: "Victor Vendedor", papel: "vendedor", base_id: "ligados-internos", whatsapp: "11999990002" },
] as const;

/** Senha legível de 16 caracteres, sem letras que se confundem (l, 1, O, 0). */
function gerarSenha() {
  const letras = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let senha = "";
  for (let i = 0; i < 16; i++) senha += letras[randomInt(letras.length)];
  return `${senha.slice(0, 4)}-${senha.slice(4, 8)}-${senha.slice(8, 12)}-${senha.slice(12)}`;
}

const novaSenha = process.argv.includes("--nova-senha");
const { data: lista, error: erroLista } = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (erroLista) throw new Error(`Não consegui listar os usuários: ${erroLista.message}`);

const linhas: string[] = [];
for (const u of USUARIOS) {
  const existente = lista.users.find((x) => x.email === u.email);
  let id = existente?.id;
  let senha: string | null = null;

  if (!existente) {
    senha = gerarSenha();
    const { data, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome: u.nome },
    });
    if (error || !data.user) throw new Error(`Erro ao criar ${u.email}: ${error?.message}`);
    id = data.user.id;
    console.log(`criado: ${u.email} (${u.papel})`);
  } else if (novaSenha) {
    senha = gerarSenha();
    const { error } = await supabase.auth.admin.updateUserById(existente.id, { password: senha });
    if (error) throw new Error(`Erro ao trocar a senha de ${u.email}: ${error.message}`);
    console.log(`senha nova: ${u.email}`);
  } else {
    console.log(`já existe: ${u.email} (senha mantida)`);
  }

  const { error: erroPerfil } = await supabase.from("perfis").upsert({
    id,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    base_id: u.base_id,
    whatsapp: u.whatsapp,
    ativo: true,
  });
  if (erroPerfil) throw new Error(`Erro no perfil de ${u.email}: ${erroPerfil.message}`);

  if (senha) linhas.push(`| ${u.papel === "admin" ? "Administrador" : "Vendedor"} | ${u.email} | \`${senha}\` |`);
}

if (linhas.length) {
  const arquivo = raiz("acessos-de-teste.local.md");
  writeFileSync(
    arquivo,
    [
      "# Acessos de teste (NÃO vai para o Git)",
      "",
      `Gerado em ${new Date().toLocaleString("pt-BR")}. Mande estes acessos na entrega do teste.`,
      "",
      "| Perfil | E-mail | Senha |",
      "|---|---|---|",
      ...linhas,
      "",
    ].join("\n"),
  );
  console.log(`Senhas gravadas em acessos-de-teste.local.md`);
}
