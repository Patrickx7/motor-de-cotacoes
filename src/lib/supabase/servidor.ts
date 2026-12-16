import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

/**
 * Cliente do Supabase com a sessão do usuário logado (cookies).
 * Usa a chave pública: o que ele lê ou grava passa pelo RLS.
 * Use dentro de um <Suspense> em Server Components.
 */
export async function criarClienteServidor() {
  const cookieStore = await cookies();
  // O cliente de auth lê o relógio (Date.now) para validar o token: o io()
  // avisa o Next que isso roda a cada requisição, fora do prerender.
  await io();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesParaGravar) {
          try {
            for (const { name, value, options } of cookiesParaGravar) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Chamado de um Server Component, que não grava cookies:
            // o proxy renova a sessão na próxima requisição.
          }
        },
      },
    },
  );
}
